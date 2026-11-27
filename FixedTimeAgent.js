// ============================================================
// FixedTimeAgent.js — Baseline fixed-cycle signal timing
// Always cycles NS_GREEN → NS_YELLOW → EW_GREEN → EW_YELLOW
// regardless of actual traffic conditions.
// ============================================================

import { PHASES, TIMING } from '../simulation/constants.js';

export class FixedTimeAgent {
  constructor() {
    this.name = 'Fixed-Time';
    this.description = 'Cycles through fixed green/yellow timings for each direction, ignoring traffic conditions.';
    this.lastDecisionReason = 'Cycling through fixed NS → EW schedule.';
  }

  reset() {
    this.lastDecisionReason = 'Cycling through fixed NS → EW schedule.';
  }

  /**
   * Called each tick. Returns a decision object.
   * @param {object} obs — traffic observations from the engine
   * @param {object} signalSnapshot — current signal state
   */
  decide(obs, signalSnapshot) {
    const { phase, timeRemaining } = signalSnapshot;

    // Only decide when phase expires (time remaining = 0)
    if (timeRemaining > 0) return null;

    // Fixed cycle: NS_GREEN → EW_GREEN → repeat
    if (phase === PHASES.NS_GREEN || phase === PHASES.NS_YELLOW) {
      const reason = `Fixed-Time: NS green for ${TIMING.FIXED_GREEN / 1000}s completed. Switching to EW green.`;
      this.lastDecisionReason = reason;
      return {
        targetPhase: PHASES.EW_GREEN,
        duration: TIMING.FIXED_GREEN,
        reason,
      };
    }

    if (phase === PHASES.EW_GREEN || phase === PHASES.EW_YELLOW) {
      const reason = `Fixed-Time: EW green for ${TIMING.FIXED_GREEN / 1000}s completed. Switching to NS green.`;
      this.lastDecisionReason = reason;
      return {
        targetPhase: PHASES.NS_GREEN,
        duration: TIMING.FIXED_GREEN,
        reason,
      };
    }

    // After ALL_RED or PEDESTRIAN: resume NS_GREEN
    const reason = 'Fixed-Time: Resuming NS green phase after clearance.';
    this.lastDecisionReason = reason;
    return {
      targetPhase: PHASES.NS_GREEN,
      duration: TIMING.FIXED_GREEN,
      reason,
    };
  }

  getInternalState() {
    return {
      algorithm: 'Fixed-Time Cycle',
      nextPhase: 'Determined by cycle position',
      decision: this.lastDecisionReason,
    };
  }
}
