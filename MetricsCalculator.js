// ============================================================
// MetricsCalculator.js — Real metrics from simulation events
// ============================================================

export class MetricsCalculator {
  constructor() {
    this.reset();
  }

  reset() {
    this._vehiclesServed = 0;
    this._totalWaitTimeMs = 0;        // sum of wait times of exited vehicles
    this._waitTimeSamples = 0;        // number of vehicles that waited
    this._throughputHistory = [];     // timestamps of vehicles that passed (ms)
    this._queueSamples = [];          // { time, total } snapshots
    this._pedWaitTimeSamples = [];    // wait times of pedestrians who crossed
    this._pedCrossed = 0;
    this._emergencyCount = 0;
    this._emergencyResponseTimes = []; // ms from detection to clearance
    this._currentEmergencyStart = null;
    this._simulationTimeMs = 0;
    this._fairnessHistory = [];        // per-direction wait differences
  }

  // ── Called each tick ────────────────────────────────────

  tick(dtMs, vehicles, pedestrians) {
    this._simulationTimeMs += dtMs;

    // Sample queue lengths
    const queueLengths = this._getQueueLengths(vehicles);
    const totalQueue = Object.values(queueLengths).reduce((a, b) => a + b, 0);
    this._queueSamples.push({ time: this._simulationTimeMs, total: totalQueue, perDir: { ...queueLengths } });

    // Keep only last 600 samples (~10min at 1 sample/second)
    if (this._queueSamples.length > 600) this._queueSamples.shift();

    // Track throughput window (last 60 seconds)
    const now = this._simulationTimeMs;
    this._throughputHistory = this._throughputHistory.filter(t => now - t < 60000);
  }

  // ── Called when a vehicle exits ─────────────────────────

  recordVehicleExit(vehicle) {
    this._vehiclesServed++;
    this._totalWaitTimeMs += vehicle.totalWaitTime;
    if (vehicle.totalWaitTime > 0) this._waitTimeSamples++;
    this._throughputHistory.push(this._simulationTimeMs);
  }

  // ── Called when pedestrian crosses ──────────────────────

  recordPedestrianCrossed(pedestrian) {
    this._pedCrossed++;
    this._pedWaitTimeSamples.push(pedestrian.waitTime);
  }

  // ── Emergency tracking ──────────────────────────────────

  recordEmergencyStart() {
    this._currentEmergencyStart = this._simulationTimeMs;
    this._emergencyCount++;
  }

  recordEmergencyClear() {
    if (this._currentEmergencyStart !== null) {
      this._emergencyResponseTimes.push(
        this._simulationTimeMs - this._currentEmergencyStart
      );
      this._currentEmergencyStart = null;
    }
  }

  // ── Computed metrics ─────────────────────────────────────

  get vehiclesProcessed() {
    return this._vehiclesServed;
  }

  get avgWaitingTimeSec() {
    if (this._waitTimeSamples === 0) return 0;
    return this._totalWaitTimeMs / this._waitTimeSamples / 1000;
  }

  get throughputPerMinute() {
    return this._throughputHistory.length; // vehicles in last 60s
  }

  get avgQueueLength() {
    if (this._queueSamples.length === 0) return 0;
    const recent = this._queueSamples.slice(-60);
    const sum = recent.reduce((a, s) => a + s.total, 0);
    return sum / recent.length;
  }

  get currentQueueLengths() {
    // Will be calculated from live vehicles passed in
    return this._lastQueueLengths || { north: 0, south: 0, east: 0, west: 0 };
  }

  get pedestrianAvgWaitSec() {
    if (this._pedWaitTimeSamples.length === 0) return 0;
    const sum = this._pedWaitTimeSamples.reduce((a, b) => a + b, 0);
    return sum / this._pedWaitTimeSamples.length / 1000;
  }

  get pedestriansCrossed() {
    return this._pedCrossed;
  }

  get emergencyVehiclesServed() {
    return this._emergencyCount;
  }

  get avgEmergencyResponseSec() {
    if (this._emergencyResponseTimes.length === 0) return 0;
    const sum = this._emergencyResponseTimes.reduce((a, b) => a + b, 0);
    return sum / this._emergencyResponseTimes.length / 1000;
  }

  /**
   * Intersection efficiency: 0–100 combined score.
   * Based on throughput, waiting time, queue, pedestrian service.
   */
  get intersectionEfficiency() {
    // Throughput score: 0-40 (max ~20 vehicles/min = good)
    const tScore = Math.min(40, (this.throughputPerMinute / 20) * 40);

    // Wait time score: 0-30 (< 15s = full score, >60s = 0)
    const avgWait = this.avgWaitingTimeSec;
    const wScore = Math.max(0, 30 - (avgWait / 60) * 30);

    // Queue score: 0-20 (avg queue < 3 = full)
    const qScore = Math.max(0, 20 - (this.avgQueueLength / 15) * 20);

    // Pedestrian score: 0-10
    const pScore = this._pedCrossed > 0
      ? Math.max(0, 10 - (this.pedestrianAvgWaitSec / 60) * 10)
      : 10;

    return Math.round(tScore + wScore + qScore + pScore);
  }

  get simulationTimeSec() {
    return this._simulationTimeMs / 1000;
  }

  // ── Internal helpers ─────────────────────────────────────

  _getQueueLengths(vehicles) {
    const q = { north: 0, south: 0, east: 0, west: 0 };
    for (const v of vehicles) {
      if (v.state === 'waiting' || (v.state === 'moving' && !v.passedStopLine)) {
        q[v.direction]++;
      }
    }
    this._lastQueueLengths = q;
    return q;
  }

  toSummary() {
    return {
      vehiclesProcessed: this.vehiclesProcessed,
      avgWaitingTimeSec: parseFloat(this.avgWaitingTimeSec.toFixed(1)),
      throughputPerMinute: this.throughputPerMinute,
      avgQueueLength: parseFloat(this.avgQueueLength.toFixed(1)),
      currentQueueLengths: this.currentQueueLengths,
      pedestrianAvgWaitSec: parseFloat(this.pedestrianAvgWaitSec.toFixed(1)),
      pedestriansCrossed: this.pedestriansCrossed,
      emergencyVehiclesServed: this.emergencyVehiclesServed,
      avgEmergencyResponseSec: parseFloat(this.avgEmergencyResponseSec.toFixed(1)),
      intersectionEfficiency: this.intersectionEfficiency,
      simulationTimeSec: parseFloat(this.simulationTimeSec.toFixed(0)),
    };
  }
}
