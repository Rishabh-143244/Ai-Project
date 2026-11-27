// ============================================================
// SimulationEngine.js — Core simulation engine
// Manages all entities, timing, agents, and metrics.
// Pure JS class — no React dependencies.
// ============================================================

import { Vehicle, mulberry32, weightedRandom } from './Vehicle.js';
import { Pedestrian } from './Pedestrian.js';
import { SignalController } from './SignalController.js';
import { MetricsCalculator } from './MetricsCalculator.js';
import { FixedTimeAgent } from '../agents/FixedTimeAgent.js';
import { SimpleReflexAgent } from '../agents/SimpleReflexAgent.js';
import { ModelBasedAgent } from '../agents/ModelBasedAgent.js';
import { UtilityBasedAgent } from '../agents/UtilityBasedAgent.js';
import {
  AGENT_TYPES, DENSITY, TIMING, TYPE_WEIGHTS,
  NS_DIRECTIONS, EW_DIRECTIONS, PHASES,
} from './constants.js';

const DIRECTIONS = ['north', 'south', 'east', 'west'];
const MAX_LOG_ENTRIES = 150;

export class SimulationEngine {
  constructor(seedOverride = null) {
    this._rng = mulberry32(seedOverride !== null ? seedOverride : Math.floor(Math.random() * 999999));

    this.isRunning = false;
    this.speedMultiplier = 1;
    this.densityKey = 'medium';
    this.agentKey = 'FIXED';
    this.simTimeMs = 0; // total simulated time (ms)

    // Entities
    this.vehicles = [];
    this.pedestrians = [];

    // Sub-systems
    this.signals = new SignalController();
    this.metrics = new MetricsCalculator();

    // Agents
    this._agents = {
      FIXED:   new FixedTimeAgent(),
      REFLEX:  new SimpleReflexAgent(),
      MODEL:   new ModelBasedAgent(),
      UTILITY: new UtilityBasedAgent(),
    };
    this._activeAgent = this._agents.FIXED;

    // Spawn timers (ms until next spawn per direction)
    this._spawnTimers = { north: 0, south: 0, east: 0, west: 0 };

    // Emergency state
    this.emergency = {
      active: false,
      direction: null,
      status: 'none', // 'detected' | 'transitioning' | 'active' | 'clearing' | 'cleared'
      vehicleId: null,
      detectedAt: null,
    };

    // Pedestrian requests
    this._pedRequests = new Set(); // sides with pending crossing request
    this._pedCooldown = {}; // cooldown per side after crossing
    this._maxPedWaitMs = 0;

    // Decision log
    this.decisionLog = [];

    // Pedestrian phase tracking
    this._pedestrianPhaseTimer = 0;
    this._pedestrianPhaseActive = false;
  }

  // ── Public controls ──────────────────────────────────────

  start() { this.isRunning = true; }
  pause() { this.isRunning = false; }

  reset() {
    this.isRunning = false;
    this.simTimeMs = 0;
    this.vehicles = [];
    this.pedestrians = [];
    this.signals.reset();
    this.metrics.reset();
    this.decisionLog = [];
    this.emergency = { active: false, direction: null, status: 'none', vehicleId: null, detectedAt: null };
    this._pedRequests = new Set();
    this._pedCooldown = {};
    this._maxPedWaitMs = 0;
    this._pedestrianPhaseTimer = 0;
    this._pedestrianPhaseActive = false;
    this._spawnTimers = { north: 0, south: 0, east: 0, west: 0 };
    Object.values(this._agents).forEach(a => a.reset?.());
    this._rng = mulberry32(Math.floor(Math.random() * 999999));
  }

  resetWithSeed(seed) {
    this.reset();
    this._rng = mulberry32(seed);
  }

  setAgent(key) {
    this.agentKey = key;
    this._activeAgent = this._agents[key] || this._agents.FIXED;
    this._log(`Agent changed to: ${this._activeAgent.name}`, 'system');
  }

  setDensity(key) { this.densityKey = key; }

  setSpeed(mult) { this.speedMultiplier = mult; }

  spawnVehicle(direction = null, type = null) {
    const dir = direction || DIRECTIONS[Math.floor(this._rng() * 4)];
    const t = type || weightedRandom(this._rng, TYPE_WEIGHTS);
    const v = new Vehicle(dir, t, false, this._rng);
    v.spawnTime = this.simTimeMs;
    this.vehicles.push(v);
  }

  spawnEmergencyVehicle(direction = null) {
    if (this.emergency.active) return; // one at a time
    const dir = direction || DIRECTIONS[Math.floor(this._rng() * 4)];
    const v = new Vehicle(dir, 'ambulance', true, this._rng);
    v.spawnTime = this.simTimeMs;
    this.vehicles.push(v);

    this.emergency.active = true;
    this.emergency.direction = dir;
    this.emergency.vehicleId = v.id;
    this.emergency.status = 'detected';
    this.emergency.detectedAt = this.simTimeMs;

    this.metrics.recordEmergencyStart();
    this._log(`🚨 EMERGENCY: Ambulance detected on ${dir.toUpperCase()} approach. Initiating preemption.`, 'emergency');

    // Trigger preemption
    this.signals.activateEmergency(dir);
  }

  requestPedestrianCrossing(side) {
    if (this._pedCooldown[side] > 0) return;
    this._pedRequests.add(side);
    // Spawn some pedestrians at this crossing
    const count = 1 + Math.floor(this._rng() * 3);
    for (let i = 0; i < count; i++) {
      this.pedestrians.push(new Pedestrian(side, this._rng));
    }
    this._log(`🚶 Pedestrian crossing requested on ${side.toUpperCase()} crosswalk.`, 'pedestrian');
  }

  // ── Main tick ────────────────────────────────────────────

  /**
   * Advance simulation by dtMs milliseconds.
   * This is called by the React animation loop.
   */
  tick(dtMs) {
    if (!this.isRunning) return;

    this.simTimeMs += dtMs;

    // 1. Spawn vehicles
    this._handleSpawning(dtMs);

    // 2. Update signals
    const phaseChanged = this.signals.update(dtMs);

    // 3. Emergency vehicle management
    this._handleEmergency(dtMs);

    // 4. Pedestrian phase management
    this._handlePedestrianPhase(dtMs);

    // 5. Agent decision-making (on phase change or every 500ms)
    if (phaseChanged || this._shouldRunAgent()) {
      this._runAgent();
    }

    // 6. Update vehicles
    this._updateVehicles(dtMs);

    // 7. Update pedestrians
    this._updatePedestrians(dtMs);

    // 8. Update metrics
    this.metrics.tick(dtMs, this.vehicles, this.pedestrians);

    // 9. Cooldowns
    for (const side of Object.keys(this._pedCooldown)) {
      this._pedCooldown[side] = Math.max(0, this._pedCooldown[side] - dtMs);
    }
  }

  // ── Spawning ─────────────────────────────────────────────

  _handleSpawning(dtMs) {
    const rate = DENSITY[this.densityKey]?.rate || 0.25; // vehicles/sec per direction
    const intervalMs = 1000 / rate;

    for (const dir of DIRECTIONS) {
      this._spawnTimers[dir] -= dtMs;
      if (this._spawnTimers[dir] <= 0) {
        // Jitter interval to avoid bunching (±20%)
        this._spawnTimers[dir] = intervalMs * (0.8 + this._rng() * 0.4);

        // Don't spawn more than 15 vehicles per direction
        const inDir = this.vehicles.filter(v => v.direction === dir && v.state !== 'exited').length;
        if (inDir < 15) {
          const type = weightedRandom(this._rng, TYPE_WEIGHTS);
          const v = new Vehicle(dir, type, false, this._rng);
          v.spawnTime = this.simTimeMs;
          this.vehicles.push(v);
        }
      }
    }
  }

  // ── Agent ────────────────────────────────────────────────

  _agentTickAccumulator = 0;

  _shouldRunAgent() {
    this._agentTickAccumulator += 1;
    if (this._agentTickAccumulator >= 30) { // every ~30 ticks
      this._agentTickAccumulator = 0;
      return true;
    }
    return false;
  }

  _runAgent() {
    if (this.emergency.active) return; // emergency has control
    if (this._pedestrianPhaseActive) return;

    const obs = this._buildObservations();
    const signalSnap = this.signals.toSnapshot();

    const decision = this._activeAgent.decide(obs, signalSnap);
    if (!decision) return;

    const { targetPhase, duration, reason } = decision;
    const accepted = this.signals.requestPhase(targetPhase, duration);

    if (accepted || reason) {
      this._logDecision(signalSnap, targetPhase, reason, obs);
    }
  }

  _buildObservations() {
    const queues = {};
    const avgWaitTimes = {};
    let maxPedWait = 0;

    for (const dir of DIRECTIONS) {
      const waiting = this.vehicles.filter(
        v => v.direction === dir && !v.passedStopLine && v.state !== 'exited'
      );
      queues[dir] = waiting.length;
      const totalWait = waiting.reduce((s, v) => s + v.waitTime, 0);
      avgWaitTimes[dir] = waiting.length > 0 ? totalWait / waiting.length / 1000 : 0;
    }

    for (const p of this.pedestrians.filter(p => p.state === 'waiting')) {
      maxPedWait = Math.max(maxPedWait, p.waitTime);
    }

    return {
      queues,
      avgWaitTimes,
      hasEmergency: this.emergency.active,
      emergencyDirection: this.emergency.direction,
      pedestrianWaiting: maxPedWait,
      maxPedestrianWait: TIMING.MAX_PEDESTRIAN_WAIT,
      simTimeMs: this.simTimeMs,
    };
  }

  // ── Emergency handling ───────────────────────────────────

  _handleEmergency(dtMs) {
    if (!this.emergency.active) return;

    const ev = this.vehicles.find(v => v.id === this.emergency.vehicleId);
    if (!ev) {
      // Emergency vehicle exited
      this._clearEmergency();
      return;
    }

    if (ev.state === 'exited' || ev.isExited) {
      this._clearEmergency();
      return;
    }

    // Once vehicle has passed intersection, start clearing
    if (ev.passedStopLine && ev.insideIntersection === false && this.emergency.status === 'active') {
      this.emergency.status = 'clearing';
    }

    if (this.emergency.status === 'detected' || this.emergency.status === 'transitioning') {
      this.emergency.status = 'active';
    }
  }

  _clearEmergency() {
    if (!this.emergency.active) return;
    this._log(`✅ Emergency vehicle cleared intersection. Resuming normal control.`, 'emergency');
    this.metrics.recordEmergencyClear();
    this.signals.clearEmergency();
    this.emergency = { active: false, direction: null, status: 'cleared', vehicleId: null, detectedAt: null };
    setTimeout(() => { this.emergency.status = 'none'; }, 3000);
  }

  // ── Pedestrian phase ─────────────────────────────────────

  _handlePedestrianPhase(dtMs) {
    if (this.emergency.active) return;

    // Check if any pedestrian has waited too long (force crossing)
    const maxWait = Math.max(
      0,
      ...this.pedestrians
        .filter(p => p.state === 'waiting')
        .map(p => p.waitTime)
    );

    if (
      !this._pedestrianPhaseActive &&
      (maxWait > TIMING.MAX_PEDESTRIAN_WAIT || this._pedRequests.size > 0) &&
      !this.signals.isTransitioning()
    ) {
      const side = this._pedRequests.values().next().value ||
        this.pedestrians.find(p => p.state === 'waiting' && p.waitTime > TIMING.MAX_PEDESTRIAN_WAIT)?.side;

      if (side) {
        this._pedRequests.delete(side);
        this._startPedestrianPhase(side);
      }
    }

    if (this._pedestrianPhaseActive) {
      this._pedestrianPhaseTimer += dtMs;

      // Start crossing pedestrians for the active side
      for (const p of this.pedestrians) {
        if (p.state === 'waiting') {
          p.startCrossing();
        }
      }

      if (this._pedestrianPhaseTimer >= TIMING.PEDESTRIAN_CROSS) {
        this._endPedestrianPhase();
      }
    }
  }

  _startPedestrianPhase(side) {
    this._pedestrianPhaseActive = true;
    this._pedestrianPhaseTimer = 0;
    this.signals.requestPhase(PHASES.PEDESTRIAN, TIMING.PEDESTRIAN_CROSS);
    this._log(`🚶 Pedestrian phase started for ${side.toUpperCase()} crosswalk. All signals RED.`, 'pedestrian');
  }

  _endPedestrianPhase() {
    this._pedestrianPhaseActive = false;
    this._pedestrianPhaseTimer = 0;
    // Record crossed pedestrians
    for (const p of this.pedestrians) {
      if (p.state === 'done') {
        this.metrics.recordPedestrianCrossed(p);
      }
    }
    this._log('✅ Pedestrian phase complete. Resuming vehicle traffic.', 'pedestrian');
  }

  // ── Vehicle updates ──────────────────────────────────────

  _updateVehicles(dtMs) {
    const dtSec = dtMs / 1000;

    // Sort each direction's vehicles by proximity to intersection (closest first)
    const byDir = {};
    for (const dir of DIRECTIONS) {
      byDir[dir] = this.vehicles
        .filter(v => v.direction === dir && v.state !== 'exited')
        .sort((a, b) => a.distToStopLine - b.distToStopLine);
    }

    for (const dir of DIRECTIONS) {
      const signal = this.signals.getLight(dir);
      for (const v of byDir[dir]) {
        v.update(dtSec, byDir[dir], signal);

        // Check if exited
        if (v.state === 'exited' || v.isExited) {
          if (!v.hasCleared) {
            v.hasCleared = true;
            this.metrics.recordVehicleExit(v);
          }
        }
      }
    }

    // Remove exited vehicles
    this.vehicles = this.vehicles.filter(v => !v.isExited && v.state !== 'exited');
  }

  // ── Pedestrian updates ───────────────────────────────────

  _updatePedestrians(dtMs) {
    for (const p of this.pedestrians) {
      p.update(dtMs);
    }
    // Remove done pedestrians after a brief delay (they've crossed)
    this.pedestrians = this.pedestrians.filter(p => !p.isDone);
  }

  // ── Logging ──────────────────────────────────────────────

  _logDecision(prevSnap, newPhase, reason, obs) {
    const nsQ = (obs.queues.north || 0) + (obs.queues.south || 0);
    const ewQ = (obs.queues.east || 0) + (obs.queues.west || 0);
    const entry = {
      id: this.decisionLog.length,
      timeMs: this.simTimeMs,
      timeFmt: this._formatTime(this.simTimeMs),
      agent: this._activeAgent.name,
      prevPhase: prevSnap.phase,
      newPhase,
      nsQueue: nsQ,
      ewQueue: ewQ,
      reason: reason || 'No reason provided.',
      type: 'decision',
    };
    this.decisionLog.unshift(entry);
    if (this.decisionLog.length > MAX_LOG_ENTRIES) {
      this.decisionLog.pop();
    }
  }

  _log(message, type = 'info') {
    const entry = {
      id: this.decisionLog.length,
      timeMs: this.simTimeMs,
      timeFmt: this._formatTime(this.simTimeMs),
      agent: this._activeAgent.name,
      reason: message,
      type,
    };
    this.decisionLog.unshift(entry);
    if (this.decisionLog.length > MAX_LOG_ENTRIES) this.decisionLog.pop();
  }

  _formatTime(ms) {
    const totalSec = Math.floor(ms / 1000);
    const m = Math.floor(totalSec / 60).toString().padStart(2, '0');
    const s = (totalSec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  }

  // ── Snapshot for React ───────────────────────────────────

  getSnapshot() {
    const queues = {};
    const waitingCounts = {};
    for (const dir of DIRECTIONS) {
      const notPassed = this.vehicles.filter(
        v => v.direction === dir && !v.passedStopLine && v.state !== 'exited'
      );
      queues[dir] = notPassed.length;
      waitingCounts[dir] = notPassed.filter(v => v.state === 'waiting').length;
    }

    return {
      isRunning: this.isRunning,
      simTimeMs: this.simTimeMs,
      simTimeFmt: this._formatTime(this.simTimeMs),
      signals: this.signals.toSnapshot(),
      metrics: this.metrics.toSummary(),
      queues,
      waitingCounts,
      emergency: { ...this.emergency },
      agentKey: this.agentKey,
      agentName: this._activeAgent.name,
      agentState: this._activeAgent.getInternalState?.() || {},
      agentScores: this._activeAgent.lastScores || null,
      decisionLog: this.decisionLog.slice(0, 50),
      pedestrianWaiting: this.pedestrians.filter(p => p.state === 'waiting').length,
      densityKey: this.densityKey,
      speedMultiplier: this.speedMultiplier,
    };
  }

  // For canvas — raw entity access
  getEntities() {
    return {
      vehicles: this.vehicles.map(v => v.toSnapshot()),
      pedestrians: this.pedestrians.map(p => p.toSnapshot()),
      signals: this.signals.toSnapshot(),
      emergency: { ...this.emergency },
    };
  }
}
