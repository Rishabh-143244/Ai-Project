// ============================================================
// ModelBasedAgent.js — Maintains internal world model
// Tracks trends, predictions, and historical patterns.
// Makes proactive decisions using its internal state.
// ============================================================

import { PHASES, TIMING } from '../simulation/constants.js';

const HISTORY_WINDOW = 10;   // keep last N observations
const TREND_THRESHOLD = 1.5; // queue growth per observation to call "increasing"

export class ModelBasedAgent {
  constructor() {
    this.name = 'Model-Based';
    this.description =
      'Maintains an internal model of intersection state: trends, predictions, and congestion estimates.';

    this.reset();
  }

  reset() {
    // Internal model state
    this._queueHistory = {
      north: [], south: [], east: [], west: [],
    };
    this._arrivalRates = { ns: 0, ew: 0 }; // estimated vehicles/sec
    this._congestionLevel = { ns: 'low', ew: 'low' };
    this._trend = { ns: 'stable', ew: 'stable' };
    this._lastQueues = { north: 0, south: 0, east: 0, west: 0 };
    this._pedWaitingTime = 0;
    this._phaseSwitchCount = 0;
    this.lastDecisionReason = 'Initializing internal model.';
    this.currentDecision = 'Observing traffic patterns.';
    this._ticksSinceObservation = 0;
  }

  decide(obs, signalSnapshot) {
    const { phase, timeRemaining, timeElapsed } = signalSnapshot;
    const { queues, avgWaitTimes, hasEmergency, pedestrianWaiting } = obs;

    // Update internal model
    this._updateModel(queues, pedestrianWaiting);

    // Don't interrupt transitions
    if (
      phase === PHASES.NS_YELLOW ||
      phase === PHASES.EW_YELLOW ||
      phase === PHASES.ALL_RED
    ) return null;

    if (hasEmergency) {
      this.lastDecisionReason = 'Model: Emergency detected → yielding to preemption.';
      return null;
    }

    const nsTotal = (queues.north || 0) + (queues.south || 0);
    const ewTotal = (queues.east || 0) + (queues.west || 0);
    const nsWait = (avgWaitTimes?.north || 0) + (avgWaitTimes?.south || 0);
    const ewWait = (avgWaitTimes?.east || 0) + (avgWaitTimes?.west || 0);

    if (phase === PHASES.NS_GREEN) {
      // Model: predict if we should switch based on trend
      const ewTrend = this._trend.ew;
      const nsTrend = this._trend.ns;

      // If EW is rapidly building while NS is draining → switch early
      if (
        timeElapsed >= TIMING.MIN_GREEN &&
        ewTrend === 'increasing' &&
        this._congestionLevel.ew === 'high' &&
        nsTotal < 3 &&
        ewTotal > 5
      ) {
        const reason = `Model: EW trend is INCREASING (est. ${ewTotal} waiting, ${this._arrivalRates.ew.toFixed(2)}/s arrival). NS queue draining (${nsTotal}). Proactive switch to EW.`;
        this.lastDecisionReason = reason;
        this._phaseSwitchCount++;
        return { targetPhase: PHASES.EW_GREEN, duration: this._estimateDuration('ew'), reason };
      }

      // Extend if NS still building
      if (
        nsTrend === 'increasing' &&
        nsTotal > 4 &&
        timeElapsed < TIMING.MAX_GREEN &&
        timeRemaining < 4000
      ) {
        const ext = Math.min(TIMING.FIXED_GREEN, TIMING.MAX_GREEN - timeElapsed);
        const reason = `Model: NS trend INCREASING (queue=${nsTotal}, est. ${this._arrivalRates.ns.toFixed(2)}/s). Extending green by ${(ext / 1000).toFixed(0)}s.`;
        this.lastDecisionReason = reason;
        return { targetPhase: PHASES.NS_GREEN, duration: timeElapsed + ext, reason };
      }

      // Normal expiry
      if (timeRemaining <= 0) {
        const dur = this._estimateDuration('ew');
        const reason = `Model: NS phase complete. EW congestion: ${this._congestionLevel.ew}. Allocating ${(dur / 1000).toFixed(0)}s for EW.`;
        this.lastDecisionReason = reason;
        this._phaseSwitchCount++;
        return { targetPhase: PHASES.EW_GREEN, duration: dur, reason };
      }
    }

    if (phase === PHASES.EW_GREEN) {
      const ewTrend = this._trend.ew;
      const nsTrend = this._trend.ns;

      // Proactive switch if NS building fast
      if (
        timeElapsed >= TIMING.MIN_GREEN &&
        nsTrend === 'increasing' &&
        this._congestionLevel.ns === 'high' &&
        ewTotal < 3 &&
        nsTotal > 5
      ) {
        const reason = `Model: NS trend INCREASING (${nsTotal} waiting). EW draining (${ewTotal}). Proactive switch to NS.`;
        this.lastDecisionReason = reason;
        this._phaseSwitchCount++;
        return { targetPhase: PHASES.NS_GREEN, duration: this._estimateDuration('ns'), reason };
      }

      // Extend if EW still building
      if (
        ewTrend === 'increasing' &&
        ewTotal > 4 &&
        timeElapsed < TIMING.MAX_GREEN &&
        timeRemaining < 4000
      ) {
        const ext = Math.min(TIMING.FIXED_GREEN, TIMING.MAX_GREEN - timeElapsed);
        const reason = `Model: EW trend INCREASING (queue=${ewTotal}). Extending green by ${(ext / 1000).toFixed(0)}s.`;
        this.lastDecisionReason = reason;
        return { targetPhase: PHASES.EW_GREEN, duration: timeElapsed + ext, reason };
      }

      // Normal expiry
      if (timeRemaining <= 0) {
        const dur = this._estimateDuration('ns');
        const reason = `Model: EW phase complete. NS congestion: ${this._congestionLevel.ns}. Allocating ${(dur / 1000).toFixed(0)}s for NS.`;
        this.lastDecisionReason = reason;
        this._phaseSwitchCount++;
        return { targetPhase: PHASES.NS_GREEN, duration: dur, reason };
      }
    }

    // After pedestrian/clearance
    if (phase === PHASES.PEDESTRIAN || phase === PHASES.ALL_RED) {
      if (timeRemaining <= 0) {
        const target = nsTotal >= ewTotal ? PHASES.NS_GREEN : PHASES.EW_GREEN;
        const dur = this._estimateDuration(target === PHASES.NS_GREEN ? 'ns' : 'ew');
        const reason = `Model: Resuming. NS queue=${nsTotal}, EW queue=${ewTotal}. Starting ${target === PHASES.NS_GREEN ? 'NS' : 'EW'}.`;
        this.lastDecisionReason = reason;
        return { targetPhase: target, duration: dur, reason };
      }
    }

    return null;
  }

  _updateModel(queues, pedestrianWaiting) {
    this._ticksSinceObservation++;
    if (this._ticksSinceObservation < 5) return; // sample every ~5 ticks
    this._ticksSinceObservation = 0;

    // Update history
    for (const dir of ['north', 'south', 'east', 'west']) {
      const hist = this._queueHistory[dir];
      hist.push(queues[dir] || 0);
      if (hist.length > HISTORY_WINDOW) hist.shift();
    }

    // Compute NS and EW totals over history
    const nsHist = this._queueHistory.north.map((v, i) =>
      v + (this._queueHistory.south[i] || 0)
    );
    const ewHist = this._queueHistory.east.map((v, i) =>
      v + (this._queueHistory.west[i] || 0)
    );

    // Trend detection (compare first half vs second half of history)
    this._trend.ns = this._computeTrend(nsHist);
    this._trend.ew = this._computeTrend(ewHist);

    // Congestion levels
    const nsNow = (queues.north || 0) + (queues.south || 0);
    const ewNow = (queues.east || 0) + (queues.west || 0);
    this._congestionLevel.ns = nsNow >= 8 ? 'high' : nsNow >= 4 ? 'medium' : 'low';
    this._congestionLevel.ew = ewNow >= 8 ? 'high' : ewNow >= 4 ? 'medium' : 'low';

    // Estimate arrival rates
    if (nsHist.length >= 2) {
      this._arrivalRates.ns = Math.max(0, (nsHist[nsHist.length - 1] - nsHist[0]) / nsHist.length) * 0.1;
    }
    if (ewHist.length >= 2) {
      this._arrivalRates.ew = Math.max(0, (ewHist[ewHist.length - 1] - ewHist[0]) / ewHist.length) * 0.1;
    }

    this._pedWaitingTime = pedestrianWaiting || 0;
  }

  _computeTrend(hist) {
    if (hist.length < 4) return 'stable';
    const half = Math.floor(hist.length / 2);
    const early = hist.slice(0, half).reduce((a, b) => a + b, 0) / half;
    const late = hist.slice(half).reduce((a, b) => a + b, 0) / (hist.length - half);
    if (late > early + TREND_THRESHOLD) return 'increasing';
    if (late < early - TREND_THRESHOLD) return 'decreasing';
    return 'stable';
  }

  /**
   * Estimate optimal green duration for a direction based on model.
   */
  _estimateDuration(dir) {
    const congestion = dir === 'ns' ? this._congestionLevel.ns : this._congestionLevel.ew;
    const trend = dir === 'ns' ? this._trend.ns : this._trend.ew;

    let base = TIMING.FIXED_GREEN;
    if (congestion === 'high') base = Math.min(TIMING.MAX_GREEN, base * 1.5);
    if (congestion === 'low') base = Math.max(TIMING.MIN_GREEN, base * 0.75);
    if (trend === 'increasing') base = Math.min(TIMING.MAX_GREEN, base * 1.2);
    if (trend === 'decreasing') base = Math.max(TIMING.MIN_GREEN, base * 0.8);

    return Math.round(base);
  }

  getInternalState() {
    return {
      algorithm: 'Model-Based State Tracking',
      trend: { ns: this._trend.ns, ew: this._trend.ew },
      congestion: { ns: this._congestionLevel.ns, ew: this._congestionLevel.ew },
      arrivalRate: {
        ns: this._arrivalRates.ns.toFixed(3) + '/s',
        ew: this._arrivalRates.ew.toFixed(3) + '/s',
      },
      pedestrianWaitMs: this._pedWaitingTime.toFixed(0),
      phaseSwitches: this._phaseSwitchCount,
      currentDecision: this.lastDecisionReason,
      queueHistory: {
        ns: [...(this._queueHistory.north || [])],
        ew: [...(this._queueHistory.east || [])],
      },
    };
  }
}
