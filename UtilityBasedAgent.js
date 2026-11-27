// ============================================================
// UtilityBasedAgent.js — Scores each possible phase by utility
// Selects the phase with the highest valid utility score.
// All factors and weights are transparent and configurable.
// ============================================================

import { PHASES, TIMING } from '../simulation/constants.js';

// Utility function weights (sum to 1.0)
const WEIGHTS = {
  vehicleDemand:    0.30,  // number of waiting vehicles
  waitingTime:      0.25,  // average vehicle waiting time
  pedestrianFair:   0.15,  // pedestrian waiting fairness
  emergencyPrio:    0.20,  // emergency vehicle priority
  congestionReduce: 0.10,  // balance/reduce overall congestion
};

const MAX_QUEUE_FOR_SCORING = 15;
const MAX_WAIT_FOR_SCORING = 60; // seconds

export class UtilityBasedAgent {
  constructor() {
    this.name = 'Utility-Based';
    this.description =
      'Scores each possible phase using a utility function with configurable weights. Selects the highest-utility valid phase.';

    this.reset();
  }

  reset() {
    this.lastScores = { NS_GREEN: 0, EW_GREEN: 0 };
    this.lastDecisionReason = 'Computing initial utility scores.';
    this.breakdown = {};
    this._decisionCount = 0;
  }

  decide(obs, signalSnapshot) {
    const { phase, timeRemaining, timeElapsed } = signalSnapshot;
    const { queues, avgWaitTimes, hasEmergency, pedestrianWaiting, maxPedestrianWait } = obs;

    // Don't interrupt transitions
    if (
      phase === PHASES.NS_YELLOW ||
      phase === PHASES.EW_YELLOW ||
      phase === PHASES.ALL_RED
    ) return null;

    if (hasEmergency) {
      this.lastDecisionReason = 'Utility: Emergency active → yielding to preemption.';
      return null;
    }

    // Safety: respect minimum green time
    if (
      (phase === PHASES.NS_GREEN || phase === PHASES.EW_GREEN) &&
      timeElapsed < TIMING.MIN_GREEN
    ) return null;

    // Compute utility for both phases
    const nsScore = this._computeUtility('ns', queues, avgWaitTimes, pedestrianWaiting, maxPedestrianWait, hasEmergency);
    const ewScore = this._computeUtility('ew', queues, avgWaitTimes, pedestrianWaiting, maxPedestrianWait, hasEmergency);

    this.lastScores = { NS_GREEN: parseFloat(nsScore.total.toFixed(2)), EW_GREEN: parseFloat(ewScore.total.toFixed(2)) };
    this.breakdown = { ns: nsScore, ew: ewScore };

    // Decide: if currently in NS and EW has higher utility, switch
    // If currently in EW and NS has higher utility, switch
    // Also check max green hasn't been exceeded

    const maxExceeded = timeElapsed >= TIMING.MAX_GREEN;

    if (phase === PHASES.NS_GREEN) {
      if ((ewScore.total > nsScore.total + 0.05 && timeRemaining <= 2000) || maxExceeded) {
        const dur = this._estimateDuration(ewScore);
        const reason = this._buildReason('EW', ewScore, nsScore);
        this.lastDecisionReason = reason;
        this._decisionCount++;
        return { targetPhase: PHASES.EW_GREEN, duration: dur, reason };
      }
      if (timeRemaining <= 0 && nsScore.total >= ewScore.total) {
        const dur = this._estimateDuration(nsScore);
        const reason = `Utility: NS score (${nsScore.total.toFixed(2)}) ≥ EW score (${ewScore.total.toFixed(2)}). Extending NS green.`;
        this.lastDecisionReason = reason;
        return { targetPhase: PHASES.NS_GREEN, duration: dur, reason };
      }
      if (timeRemaining <= 0) {
        const dur = this._estimateDuration(ewScore);
        const reason = this._buildReason('EW', ewScore, nsScore);
        this.lastDecisionReason = reason;
        this._decisionCount++;
        return { targetPhase: PHASES.EW_GREEN, duration: dur, reason };
      }
    }

    if (phase === PHASES.EW_GREEN) {
      if ((nsScore.total > ewScore.total + 0.05 && timeRemaining <= 2000) || maxExceeded) {
        const dur = this._estimateDuration(nsScore);
        const reason = this._buildReason('NS', nsScore, ewScore);
        this.lastDecisionReason = reason;
        this._decisionCount++;
        return { targetPhase: PHASES.NS_GREEN, duration: dur, reason };
      }
      if (timeRemaining <= 0 && ewScore.total >= nsScore.total) {
        const dur = this._estimateDuration(ewScore);
        const reason = `Utility: EW score (${ewScore.total.toFixed(2)}) ≥ NS score (${nsScore.total.toFixed(2)}). Extending EW green.`;
        this.lastDecisionReason = reason;
        return { targetPhase: PHASES.EW_GREEN, duration: dur, reason };
      }
      if (timeRemaining <= 0) {
        const dur = this._estimateDuration(nsScore);
        const reason = this._buildReason('NS', nsScore, ewScore);
        this.lastDecisionReason = reason;
        this._decisionCount++;
        return { targetPhase: PHASES.NS_GREEN, duration: dur, reason };
      }
    }

    // After pedestrian/clearance
    if (phase === PHASES.PEDESTRIAN || phase === PHASES.ALL_RED) {
      if (timeRemaining <= 0) {
        if (nsScore.total >= ewScore.total) {
          const dur = this._estimateDuration(nsScore);
          this.lastDecisionReason = `Utility resuming: NS score higher (${nsScore.total.toFixed(2)} vs ${ewScore.total.toFixed(2)}).`;
          return { targetPhase: PHASES.NS_GREEN, duration: dur, reason: this.lastDecisionReason };
        } else {
          const dur = this._estimateDuration(ewScore);
          this.lastDecisionReason = `Utility resuming: EW score higher (${ewScore.total.toFixed(2)} vs ${nsScore.total.toFixed(2)}).`;
          return { targetPhase: PHASES.EW_GREEN, duration: dur, reason: this.lastDecisionReason };
        }
      }
    }

    return null;
  }

  /**
   * Compute utility score for giving 'dir' (ns or ew) a green phase.
   */
  _computeUtility(dir, queues, avgWaitTimes, pedWaiting, maxPedWait, hasEmergency) {
    const q1 = dir === 'ns' ? (queues.north || 0) : (queues.east || 0);
    const q2 = dir === 'ns' ? (queues.south || 0) : (queues.west || 0);
    const qOpp1 = dir === 'ns' ? (queues.east || 0) : (queues.north || 0);
    const qOpp2 = dir === 'ns' ? (queues.west || 0) : (queues.south || 0);

    const totalQ = q1 + q2;
    const totalOpp = qOpp1 + qOpp2;

    const w1key = dir === 'ns' ? 'north' : 'east';
    const w2key = dir === 'ns' ? 'south' : 'west';
    const avgWait = ((avgWaitTimes?.[w1key] || 0) + (avgWaitTimes?.[w2key] || 0)) / 2;

    // 1. Vehicle demand score (normalized 0-1)
    const vehicleDemandScore = Math.min(totalQ / MAX_QUEUE_FOR_SCORING, 1);

    // 2. Waiting time score (penalize long waits)
    const waitScore = Math.min(avgWait / MAX_WAIT_FOR_SCORING, 1);

    // 3. Pedestrian fairness (if pedestrians have waited long, reduce score for vehicle phases)
    const pedWaitSec = (pedWaiting || 0) / 1000;
    const pedFairnessScore = pedWaitSec > 30 ? (1 - Math.min(pedWaitSec / 90, 1)) : 1;

    // 4. Emergency priority (high score for direction with emergency vehicle)
    const emergencyScore = hasEmergency ? 0 : 0.5; // agents shouldn't score emergency here, engine handles it

    // 5. Congestion reduction (reduce imbalance between NS and EW)
    const imbalance = Math.abs(totalQ - totalOpp);
    const congestionScore = Math.min(imbalance / MAX_QUEUE_FOR_SCORING, 1);

    // 6. Unfairness penalty (if already getting too much green)
    const fairnessPenalty = totalQ < totalOpp * 0.3 ? 0.3 : 0;

    const total = (
      vehicleDemandScore * WEIGHTS.vehicleDemand +
      waitScore * WEIGHTS.waitingTime +
      pedFairnessScore * WEIGHTS.pedestrianFair +
      emergencyScore * WEIGHTS.emergencyPrio +
      congestionScore * WEIGHTS.congestionReduce -
      fairnessPenalty
    );

    return {
      total: Math.max(0, total),
      vehicleDemand: parseFloat(vehicleDemandScore.toFixed(3)),
      waitingTime: parseFloat(waitScore.toFixed(3)),
      pedestrianFair: parseFloat(pedFairnessScore.toFixed(3)),
      emergency: parseFloat(emergencyScore.toFixed(3)),
      congestion: parseFloat(congestionScore.toFixed(3)),
      unfairnessPenalty: parseFloat(fairnessPenalty.toFixed(3)),
      queueTotal: totalQ,
    };
  }

  _estimateDuration(scoreObj) {
    // Higher demand → longer green, proportional to score
    const demandFactor = scoreObj.vehicleDemand;
    const duration = TIMING.MIN_GREEN + demandFactor * (TIMING.MAX_GREEN - TIMING.MIN_GREEN);
    return Math.round(Math.min(duration, TIMING.MAX_GREEN));
  }

  _buildReason(winner, winnerScore, loserScore) {
    return (
      `Utility: ${winner} selected. Score=${winnerScore.total.toFixed(3)} ` +
      `(vehicles=${winnerScore.vehicleDemand.toFixed(2)}, ` +
      `wait=${winnerScore.waitingTime.toFixed(2)}, ` +
      `ped=${winnerScore.pedestrianFair.toFixed(2)}) ` +
      `> other=${loserScore.total.toFixed(3)}. ` +
      `Queue: ${winner}=${winnerScore.queueTotal} waiting.`
    );
  }

  getInternalState() {
    return {
      algorithm: 'Multi-Criteria Utility Function',
      weights: WEIGHTS,
      scores: this.lastScores,
      breakdown: this.breakdown,
      decisions: this._decisionCount,
      currentReason: this.lastDecisionReason,
    };
  }
}
