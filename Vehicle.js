// ============================================================
// Vehicle.js — Vehicle class for the traffic simulation
// Handles movement, stopping, following, and state
// ============================================================

import {
  VEHICLE_TYPES, LANE_CENTER, STOP_LINE, INTERSECTION,
  TIMING, CAR_COLORS, TYPE_WEIGHTS,
} from './constants.js';

let _idCounter = 0;

// Simple mulberry32 seeded RNG for reproducible simulations
export function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = t + Math.imul(t ^ (t >>> 7), 61 | t) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function weightedRandom(rng, weights) {
  const keys = Object.keys(weights);
  const vals = Object.values(weights);
  const total = vals.reduce((a, b) => a + b, 0);
  let r = rng() * total;
  for (let i = 0; i < keys.length; i++) {
    r -= vals[i];
    if (r <= 0) return keys[i];
  }
  return keys[keys.length - 1];
}

export class Vehicle {
  /**
   * @param {string} direction — 'north' | 'south' | 'east' | 'west' (direction of travel)
   * @param {string} type — vehicle type key
   * @param {boolean} isEmergency — overrides type to ambulance behavior
   * @param {Function} rng — seeded random number generator
   */
  constructor(direction, type = 'car', isEmergency = false, rng = Math.random) {
    this.id = _idCounter++;
    this.direction = direction;
    this.type = isEmergency ? 'ambulance' : type;
    this.isEmergency = isEmergency || type === 'ambulance';

    const spec = VEHICLE_TYPES[this.type];
    this.length = spec.length;
    this.width = spec.width;
    this.maxSpeed = spec.speed; // px per second
    this.speed = this.maxSpeed;

    // Pick a color: ambulances are always white, cars random
    if (this.type === 'car') {
      this.color = CAR_COLORS[Math.floor(rng() * CAR_COLORS.length)];
    } else {
      this.color = spec.color;
    }

    // State machine: 'moving' | 'waiting' | 'crossing' | 'exited'
    this.state = 'moving';
    this.waitTime = 0;        // current wait streak (ms)
    this.totalWaitTime = 0;   // cumulative wait (ms)
    this.hasCleared = false;  // set true once it exits the intersection
    this.spawnTime = 0;       // simulation time at creation
    this.sirensOn = this.isEmergency;

    // Position (center of vehicle)
    this._initPosition(rng);
  }

  _initPosition(rng) {
    // Slight lateral jitter within lane so vehicles aren't perfectly centered
    const jitter = (rng() - 0.5) * 4;
    switch (this.direction) {
      case 'south':
        this.x = LANE_CENTER.south + jitter;
        this.y = -this.length / 2 - 10;
        break;
      case 'north':
        this.x = LANE_CENTER.north + jitter;
        this.y = CANVAS_HEIGHT + this.length / 2 + 10;
        break;
      case 'west':
        this.x = CANVAS_WIDTH + this.length / 2 + 10;
        this.y = LANE_CENTER.west + jitter;
        break;
      case 'east':
        this.x = -this.length / 2 - 10;
        this.y = LANE_CENTER.east + jitter;
        break;
    }
  }

  // ── Spatial helpers ─────────────────────────────────────

  /** Leading edge of vehicle in its direction of travel */
  get front() {
    switch (this.direction) {
      case 'south': return this.y + this.length / 2;
      case 'north': return this.y - this.length / 2;
      case 'west':  return this.x - this.length / 2;
      case 'east':  return this.x + this.length / 2;
    }
  }

  /** Trailing edge of vehicle */
  get rear() {
    switch (this.direction) {
      case 'south': return this.y - this.length / 2;
      case 'north': return this.y + this.length / 2;
      case 'west':  return this.x + this.length / 2;
      case 'east':  return this.x - this.length / 2;
    }
  }

  /** Distance from front of vehicle to its stop line (positive = still approaching) */
  get distToStopLine() {
    switch (this.direction) {
      case 'south': return STOP_LINE.south - this.front;
      case 'north': return this.front - STOP_LINE.north;
      case 'west':  return this.front - STOP_LINE.west;
      case 'east':  return STOP_LINE.east - this.front;
    }
  }

  /** True if vehicle is currently inside the intersection box */
  get insideIntersection() {
    switch (this.direction) {
      case 'south':
      case 'north':
        return this.y > INTERSECTION.TOP && this.y < INTERSECTION.BOTTOM;
      case 'east':
      case 'west':
        return this.x > INTERSECTION.LEFT && this.x < INTERSECTION.RIGHT;
    }
  }

  /** True if vehicle's front has passed its stop line */
  get passedStopLine() {
    return this.distToStopLine <= 0;
  }

  /** True if vehicle has fully exited the canvas */
  get isExited() {
    switch (this.direction) {
      case 'south': return this.y - this.length / 2 > 720;
      case 'north': return this.y + this.length / 2 < -20;
      case 'west':  return this.x + this.length / 2 < -20;
      case 'east':  return this.x - this.length / 2 > 720;
    }
  }

  // ── Update ───────────────────────────────────────────────

  /**
   * Update vehicle position for one simulation tick.
   * @param {number} dtSec — elapsed time in seconds
   * @param {Vehicle[]} sameDirectionVehicles — all vehicles in same lane (sorted by distance to intersection, closest first)
   * @param {string} signalColor — 'green' | 'yellow' | 'red'
   */
  update(dtSec, sameDirectionVehicles, signalColor) {
    if (this.state === 'exited') return;

    const targetSpeed = this._computeTargetSpeed(sameDirectionVehicles, signalColor);
    this.speed = this._smoothSpeed(targetSpeed, dtSec);

    if (this.speed < 0.5) {
      this.state = 'waiting';
      this.waitTime += dtSec * 1000;
      this.totalWaitTime += dtSec * 1000;
    } else {
      if (this.waitTime > 0) this.waitTime = 0;
      this.state = this.insideIntersection ? 'crossing' : 'moving';
      this._move(dtSec);
    }

    if (this.isExited) {
      this.state = 'exited';
    }
  }

  _move(dtSec) {
    const dist = this.speed * dtSec;
    switch (this.direction) {
      case 'south': this.y += dist; break;
      case 'north': this.y -= dist; break;
      case 'west':  this.x -= dist; break;
      case 'east':  this.x += dist; break;
    }
  }

  _computeTargetSpeed(sameDir, signalColor) {
    // If already past stop line (in/through intersection), ignore signal
    if (this.passedStopLine) {
      // Check vehicle ahead inside intersection
      const leader = this._findLeader(sameDir);
      if (leader) {
        const gap = this._gapTo(leader);
        if (gap < TIMING.MIN_FOLLOWING_GAP) return 0;
        if (gap < TIMING.BRAKING_DISTANCE) {
          return this.maxSpeed * (gap / TIMING.BRAKING_DISTANCE);
        }
      }
      return this.maxSpeed;
    }

    // Not yet at stop line — check signal and leader
    const dist = this.distToStopLine;

    // Check vehicle ahead (might be queued at red)
    const leader = this._findLeader(sameDir);
    let speedByLeader = this.maxSpeed;
    if (leader) {
      const gap = this._gapTo(leader);
      if (gap < TIMING.MIN_FOLLOWING_GAP) {
        speedByLeader = 0;
      } else if (gap < TIMING.BRAKING_DISTANCE) {
        speedByLeader = leader.speed * (gap / TIMING.BRAKING_DISTANCE);
      }
    }

    // Check signal
    let speedBySignal = this.maxSpeed;
    if (signalColor === 'red') {
      if (dist < TIMING.MIN_FOLLOWING_GAP) {
        speedBySignal = 0;
      } else if (dist < TIMING.BRAKING_DISTANCE) {
        speedBySignal = this.maxSpeed * (dist / TIMING.BRAKING_DISTANCE);
      }
    } else if (signalColor === 'yellow') {
      if (dist < TIMING.BRAKING_DISTANCE * 1.5) {
        // If close, treat like red; if far, treat like green (committed)
        if (dist < TIMING.MIN_FOLLOWING_GAP) {
          speedBySignal = 0;
        } else if (dist < TIMING.BRAKING_DISTANCE) {
          speedBySignal = this.maxSpeed * 0.5 * (dist / TIMING.BRAKING_DISTANCE);
        }
      }
    }

    return Math.min(speedByLeader, speedBySignal);
  }

  _smoothSpeed(target, dtSec) {
    // Smooth acceleration/deceleration
    const ACCEL = 180; // px/s²
    const DECEL = 320; // px/s²
    if (target > this.speed) {
      return Math.min(target, this.speed + ACCEL * dtSec);
    } else {
      return Math.max(target, this.speed - DECEL * dtSec);
    }
  }

  /**
   * Find the nearest vehicle ahead in the same lane.
   * "Ahead" means closer to / inside / past the intersection.
   */
  _findLeader(sameDir) {
    // sameDir is sorted: index 0 = closest to intersection
    const myIdx = sameDir.indexOf(this);
    if (myIdx === -1 || myIdx === 0) return null;
    return sameDir[myIdx - 1];
  }

  /** Gap between rear of leader and front of this vehicle */
  _gapTo(leader) {
    switch (this.direction) {
      case 'south': return leader.rear - this.front;
      case 'north': return this.front - leader.rear;
      case 'west':  return this.front - leader.rear;
      case 'east':  return leader.rear - this.front;
    }
  }

  toSnapshot() {
    return {
      id: this.id,
      direction: this.direction,
      type: this.type,
      isEmergency: this.isEmergency,
      x: this.x,
      y: this.y,
      speed: this.speed,
      state: this.state,
      length: this.length,
      width: this.width,
      color: this.color,
      waitTime: this.waitTime,
      totalWaitTime: this.totalWaitTime,
      sirensOn: this.sirensOn,
    };
  }
}

// Canvas dimensions referenced inside Vehicle
const CANVAS_WIDTH = 700;
const CANVAS_HEIGHT = 700;
