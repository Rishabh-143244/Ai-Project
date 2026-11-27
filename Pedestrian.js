// ============================================================
// Pedestrian.js — Pedestrian class for traffic simulation
// ============================================================

import { INTERSECTION, LANE_CENTER } from './constants.js';

let _pedId = 0;

export class Pedestrian {
  /**
   * @param {string} side — 'north' | 'south' | 'east' | 'west' (which crosswalk)
   * @param {Function} rng — seeded random number generator
   */
  constructor(side, rng = Math.random) {
    this.id = _pedId++;
    this.side = side;
    this.state = 'waiting'; // 'waiting' | 'crossing' | 'done'
    this.waitTime = 0;      // ms
    this.crossProgress = 0; // 0 → 1 (normalized crossing progress)
    this.crossSpeed = 0.0012; // progress units per ms (crosses in ~830ms per unit = ~12s total)

    // Visual
    this.color = this._randomColor(rng);
    this.size = 5;

    // Start position: waiting at the crosswalk edge
    this._initPos(rng);
  }

  _randomColor(rng) {
    const colors = ['#ff6b6b', '#ffd93d', '#6bcb77', '#4d96ff', '#ff922b', '#cc5de8'];
    return colors[Math.floor(rng() * colors.length)];
  }

  _initPos(rng) {
    // Position on the waiting side of the crosswalk
    switch (this.side) {
      case 'north':
        // Waiting above the intersection (south crosswalk of north approach)
        this.x = INTERSECTION.LEFT + 10 + rng() * 80;
        this.y = INTERSECTION.TOP - 15;
        this.startX = this.x;
        this.startY = this.y;
        this.endX = this.x;
        this.endY = INTERSECTION.TOP - 15; // Will be used differently
        break;
      case 'south':
        this.x = INTERSECTION.LEFT + 10 + rng() * 80;
        this.y = INTERSECTION.BOTTOM + 15;
        this.startX = this.x; this.startY = this.y;
        break;
      case 'east':
        this.x = INTERSECTION.RIGHT + 15;
        this.y = INTERSECTION.TOP + 10 + rng() * 80;
        this.startX = this.x; this.startY = this.y;
        break;
      case 'west':
        this.x = INTERSECTION.LEFT - 15;
        this.y = INTERSECTION.TOP + 10 + rng() * 80;
        this.startX = this.x; this.startY = this.y;
        break;
    }
  }

  startCrossing() {
    if (this.state !== 'waiting') return;
    this.state = 'crossing';
    this.crossProgress = 0;
  }

  update(dtMs) {
    if (this.state === 'waiting') {
      this.waitTime += dtMs;
      return;
    }
    if (this.state === 'crossing') {
      this.crossProgress += this.crossSpeed * dtMs;
      this._updateCrossingPosition();
      if (this.crossProgress >= 1) {
        this.state = 'done';
      }
    }
  }

  _updateCrossingPosition() {
    const p = Math.min(this.crossProgress, 1);
    switch (this.side) {
      case 'north':
        // Cross from above intersection (waiting) to below (otherside)
        this.y = this.startY + p * (INTERSECTION.BOTTOM + 20 - this.startY);
        break;
      case 'south':
        this.y = this.startY - p * (this.startY - INTERSECTION.TOP + 20);
        break;
      case 'east':
        this.x = this.startX - p * (this.startX - INTERSECTION.LEFT + 20);
        break;
      case 'west':
        this.x = this.startX + p * (INTERSECTION.RIGHT + 20 - this.startX);
        break;
    }
  }

  get isDone() { return this.state === 'done'; }
  get isWaiting() { return this.state === 'waiting'; }
  get isCrossing() { return this.state === 'crossing'; }

  toSnapshot() {
    return {
      id: this.id,
      side: this.side,
      x: this.x,
      y: this.y,
      state: this.state,
      waitTime: this.waitTime,
      crossProgress: this.crossProgress,
      color: this.color,
      size: this.size,
    };
  }
}
