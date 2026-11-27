// ============================================================
// SimpleReflexAgent.js — Rule-based reactive agent
// Makes decisions based ONLY on current observed traffic state.
// Uses predefined IF-THEN rules.
// ============================================================

import { PHASES, TIMING } from '../simulation/constants.js';

const EXTEND_THRESHOLD = 5;      // vehicles waiting to trigger extension
const SWITCH_THRESHOLD = 6;      // vehicles on other side to trigger early switch
const MIN_SWITCH_ELAPSED = 8000; // ms: don't switch before this

export class SimpleReflexAgent {
  constructor() {
    this.name = 'Simple Reflex';
    this.description =
      'Applies IF-THEN rules based on current queue observations. Can extend green or switch early.';
    this.lastDecisionReason = 'Waiting for initial observations.';
    this._activeRule = null;
  }

  reset() {
    this.lastDecisionReason = 'Waiting for initial observations.';
    this._activeRule = null;
  }

  decide(obs, signalSnapshot) {
    const { phase, timeRemaining, timeElapsed } = signalSnapshot;
    const { queues, hasEmergency } = obs;

    // Don't interrupt transitions
    if (
      phase === PHASES.NS_YELLOW ||
      phase === PHASES.EW_YELLOW ||
      phase === PHASES.ALL_RED
    ) return null;

    const nsQueue = (queues.north || 0) + (queues.south || 0);
    const ewQueue = (queues.east || 0) + (queues.west || 0);

    // ── Rules ───────────────────────────────────────────────

    // Rule 1: Emergency override (handled by engine, but acknowledge)
    if (hasEmergency) {
      this.lastDecisionReason = 'Rule 1 ACTIVE: Emergency vehicle detected. Yielding to emergency preemption.';
      return null;
    }

    if (phase === PHASES.NS_GREEN) {
      // Rule 2: Extend if NS queue is high and min time not reached
      if (nsQueue >= EXTEND_THRESHOLD && timeElapsed < TIMING.MAX_GREEN) {
        const extension = Math.min(TIMING.FIXED_GREEN, TIMING.MAX_GREEN - timeElapsed);
        if (timeRemaining < 3000) {
          const reason = `Rule 2 ACTIVE: NS queue = ${nsQueue} vehicles (≥ ${EXTEND_THRESHOLD}). Extending NS green by ${(extension / 1000).toFixed(0)}s.`;
          this.lastDecisionReason = reason;
          return { targetPhase: PHASES.NS_GREEN, duration: timeElapsed + extension, reason };
        }
      }

      // Rule 3: Switch early if EW queue is much larger and minimum elapsed
      if (
        ewQueue >= SWITCH_THRESHOLD &&
        nsQueue < 2 &&
        timeElapsed >= MIN_SWITCH_ELAPSED
      ) {
        const reason = `Rule 3 ACTIVE: EW queue = ${ewQueue} (high), NS queue = ${nsQueue} (low). Switching early to EW green.`;
        this.lastDecisionReason = reason;
        return { targetPhase: PHASES.EW_GREEN, duration: TIMING.FIXED_GREEN, reason };
      }

      // Rule 4: Normal expiry — switch to EW
      if (timeRemaining <= 0) {
        const reason = `Rule 4 ACTIVE: NS green phase expired (${(timeElapsed / 1000).toFixed(0)}s). Switching to EW.`;
        this.lastDecisionReason = reason;
        return { targetPhase: PHASES.EW_GREEN, duration: TIMING.FIXED_GREEN, reason };
      }
    }

    if (phase === PHASES.EW_GREEN) {
      // Rule 5: Extend if EW queue is high
      if (ewQueue >= EXTEND_THRESHOLD && timeElapsed < TIMING.MAX_GREEN) {
        const extension = Math.min(TIMING.FIXED_GREEN, TIMING.MAX_GREEN - timeElapsed);
        if (timeRemaining < 3000) {
          const reason = `Rule 5 ACTIVE: EW queue = ${ewQueue} vehicles. Extending EW green by ${(extension / 1000).toFixed(0)}s.`;
          this.lastDecisionReason = reason;
          return { targetPhase: PHASES.EW_GREEN, duration: timeElapsed + extension, reason };
        }
      }

      // Rule 6: Switch early if NS queue is much larger
      if (
        nsQueue >= SWITCH_THRESHOLD &&
        ewQueue < 2 &&
        timeElapsed >= MIN_SWITCH_ELAPSED
      ) {
        const reason = `Rule 6 ACTIVE: NS queue = ${nsQueue} (high), EW queue = ${ewQueue} (low). Switching early to NS green.`;
        this.lastDecisionReason = reason;
        return { targetPhase: PHASES.NS_GREEN, duration: TIMING.FIXED_GREEN, reason };
      }

      // Rule 7: Normal expiry
      if (timeRemaining <= 0) {
        const reason = `Rule 7 ACTIVE: EW green phase expired. Switching to NS.`;
        this.lastDecisionReason = reason;
        return { targetPhase: PHASES.NS_GREEN, duration: TIMING.FIXED_GREEN, reason };
      }
    }

    // After pedestrian or clearance phase
    if (phase === PHASES.PEDESTRIAN || phase === PHASES.ALL_RED) {
      if (timeRemaining <= 0) {
        const reason = `Resuming: ${nsQueue >= ewQueue ? 'NS' : 'EW'} has more vehicles. Starting green for that direction.`;
        this.lastDecisionReason = reason;
        const target = nsQueue >= ewQueue ? PHASES.NS_GREEN : PHASES.EW_GREEN;
        return { targetPhase: target, duration: TIMING.FIXED_GREEN, reason };
      }
    }

    return null;
  }

  getInternalState() {
    return {
      algorithm: 'IF-THEN Rule Engine',
      activeRule: this.lastDecisionReason,
      rules: [
        'Rule 1: Emergency vehicle → yield to preemption',
        'Rule 2: Extend green if current queue ≥ 5 vehicles',
        'Rule 3: Switch early if other side ≥ 6 and current ≤ 1 (after 8s)',
        'Rule 4: Switch on normal phase expiry',
        'Rule 5–7: Mirror of Rules 2–4 for other direction',
      ],
    };
  }
}
