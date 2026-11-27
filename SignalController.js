// ============================================================
// SignalController.js — Traffic signal state machine
// Enforces safety rules: no conflicting greens, yellow before switch,
// all-red clearance, minimum/maximum green times.
// ============================================================

import { PHASES, TIMING } from './constants.js';

export class SignalController {
  constructor() {
    this.reset();
  }

  reset() {
    this.phase = PHASES.NS_GREEN;
    this.phaseElapsed = 0;      // ms elapsed in current phase
    this.phaseDuration = TIMING.FIXED_GREEN; // ms total for this phase (set by agent)
    this.pendingPhase = null;   // next phase waiting after yellow/all-red
    this.pendingDuration = 0;
    this.emergencyActive = false;
    this.pedestrianPhaseActive = false;

    // Individual signal lights per approach direction
    // 'north' controls southbound vehicles, 'south' controls northbound, etc.
    this.lights = { north: 'green', south: 'green', east: 'red', west: 'red' };
  }

  // ── Accessors ────────────────────────────────────────────

  getLight(approach) {
    return this.lights[approach];
  }

  getTimeRemaining() {
    return Math.max(0, this.phaseDuration - this.phaseElapsed);
  }

  getTimeElapsed() {
    return this.phaseElapsed;
  }

  isNSGreen() {
    return this.lights.north === 'green';
  }

  isEWGreen() {
    return this.lights.east === 'green';
  }

  isTransitioning() {
    return (
      this.phase === PHASES.NS_YELLOW ||
      this.phase === PHASES.EW_YELLOW ||
      this.phase === PHASES.ALL_RED
    );
  }

  // ── Agent interface ──────────────────────────────────────

  /**
   * Agent calls this to request a phase change.
   * Safety controller decides when/how to apply it.
   * Returns true if the change was accepted immediately, false if queued.
   */
  requestPhase(targetPhase, duration) {
    // Don't interrupt yellow, all-red, or emergency
    if (this.isTransitioning() || this.emergencyActive) return false;

    // Already in the requested phase with enough time
    if (this.phase === targetPhase) {
      // Allow extending if max green not reached
      if (this.phaseElapsed < TIMING.MAX_GREEN) {
        this.phaseDuration = Math.min(
          this.phaseElapsed + Math.max(duration, TIMING.MIN_GREEN),
          TIMING.MAX_GREEN
        );
      }
      return true;
    }

    // Safety: cannot switch directly green→green; must yellow transition
    if (
      (this.phase === PHASES.NS_GREEN && targetPhase === PHASES.EW_GREEN) ||
      (this.phase === PHASES.EW_GREEN && targetPhase === PHASES.NS_GREEN) ||
      (this.phase === PHASES.NS_GREEN && targetPhase === PHASES.PEDESTRIAN) ||
      (this.phase === PHASES.EW_GREEN && targetPhase === PHASES.PEDESTRIAN)
    ) {
      this.pendingPhase = targetPhase;
      this.pendingDuration = duration;
      this._transitionToYellow();
      return false;
    }

    // After yellow/all-red, apply directly
    this._applyPhase(targetPhase, duration);
    return true;
  }

  /**
   * Emergency preemption: immediately safe-transition to give green
   * to the emergency vehicle's approach direction.
   */
  activateEmergency(approach) {
    this.emergencyActive = true;
    if (approach === 'south' || approach === 'north') {
      // NS emergency
      this.pendingPhase = 'EMERGENCY_NS';
      this.pendingDuration = TIMING.MAX_GREEN;
    } else {
      this.pendingPhase = 'EMERGENCY_EW';
      this.pendingDuration = TIMING.MAX_GREEN;
    }
    this._transitionToYellow();
  }

  clearEmergency() {
    this.emergencyActive = false;
    // Resume from all-red
    this.pendingPhase = PHASES.NS_GREEN;
    this.pendingDuration = TIMING.FIXED_GREEN;
    this._applyPhase(PHASES.ALL_RED, TIMING.ALL_RED_CLEARANCE);
  }

  // ── Internal ────────────────────────────────────────────

  _transitionToYellow() {
    if (this.phase === PHASES.NS_GREEN || this.phase === PHASES.NS_YELLOW) {
      this._applyPhase(PHASES.NS_YELLOW, TIMING.FIXED_YELLOW);
    } else {
      this._applyPhase(PHASES.EW_YELLOW, TIMING.FIXED_YELLOW);
    }
  }

  _applyPhase(phase, duration) {
    this.phase = phase;
    this.phaseElapsed = 0;
    this.phaseDuration = duration;
    this._updateLights();
  }

  _updateLights() {
    switch (this.phase) {
      case PHASES.NS_GREEN:
        this.lights = { north: 'green', south: 'green', east: 'red', west: 'red' };
        break;
      case PHASES.NS_YELLOW:
        this.lights = { north: 'yellow', south: 'yellow', east: 'red', west: 'red' };
        break;
      case PHASES.EW_GREEN:
        this.lights = { north: 'red', south: 'red', east: 'green', west: 'green' };
        break;
      case PHASES.EW_YELLOW:
        this.lights = { north: 'red', south: 'red', east: 'yellow', west: 'yellow' };
        break;
      case PHASES.ALL_RED:
        this.lights = { north: 'red', south: 'red', east: 'red', west: 'red' };
        break;
      case PHASES.PEDESTRIAN:
        this.lights = { north: 'red', south: 'red', east: 'red', west: 'red' };
        break;
      case 'EMERGENCY_NS':
        this.lights = { north: 'green', south: 'green', east: 'red', west: 'red' };
        break;
      case 'EMERGENCY_EW':
        this.lights = { north: 'red', south: 'red', east: 'green', west: 'green' };
        break;
      default:
        this.lights = { north: 'red', south: 'red', east: 'red', west: 'red' };
    }
  }

  // ── Tick ─────────────────────────────────────────────────

  /**
   * Update signal timing. Called each simulation tick.
   * @param {number} dtMs — elapsed time in milliseconds
   * @returns {boolean} true if phase just changed
   */
  update(dtMs) {
    this.phaseElapsed += dtMs;
    if (this.phaseElapsed >= this.phaseDuration) {
      return this._handlePhaseExpiry();
    }
    return false;
  }

  _handlePhaseExpiry() {
    if (this.pendingPhase) {
      const next = this.pendingPhase;
      const dur = this.pendingDuration;
      this.pendingPhase = null;
      this.pendingDuration = 0;

      if (this.phase === PHASES.NS_YELLOW || this.phase === PHASES.EW_YELLOW) {
        // Go to ALL_RED clearance first, then pending
        this.pendingPhase = next;
        this.pendingDuration = dur;
        this._applyPhase(PHASES.ALL_RED, TIMING.ALL_RED_CLEARANCE);
      } else {
        // After ALL_RED, apply pending
        this._applyPhase(next, dur);
      }
      return true;
    }

    // No pending phase — phase has expired; signal the agent to decide
    return true; // Phase expired flag
  }

  toSnapshot() {
    return {
      phase: this.phase,
      lights: { ...this.lights },
      timeRemaining: this.getTimeRemaining(),
      timeElapsed: this.phaseElapsed,
      phaseDuration: this.phaseDuration,
      emergencyActive: this.emergencyActive,
      pedestrianPhaseActive: this.pedestrianPhaseActive,
    };
  }
}
