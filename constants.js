// ============================================================
// constants.js — All simulation constants
// CSE276 Adaptive Traffic Control System
// ============================================================

export const CANVAS = {
  WIDTH: 700,
  HEIGHT: 700,
};

// Intersection box boundaries (100x100 centered at 350,350)
export const INTERSECTION = {
  LEFT: 300,
  RIGHT: 400,
  TOP: 300,
  BOTTOM: 400,
  CENTER_X: 350,
  CENTER_Y: 350,
};

// Lane center positions (where vehicle centers travel)
// south = vehicle going south (from north), in left lane of N-S road
// north = vehicle going north (from south), in right lane of N-S road
// west  = vehicle going west (from east),  in top lane of E-W road
// east  = vehicle going east (from west),  in bottom lane of E-W road
export const LANE_CENTER = {
  south: 325, // x-coordinate for southbound
  north: 375, // x-coordinate for northbound
  west: 325,  // y-coordinate for westbound
  east: 375,  // y-coordinate for eastbound
};

// Stop line positions (where vehicle FRONT should stop)
export const STOP_LINE = {
  south: 300, // y: southbound vehicles stop here (top of intersection)
  north: 400, // y: northbound vehicles stop here (bottom of intersection)
  west: 400,  // x: westbound vehicles stop here (right of intersection)
  east: 300,  // x: eastbound vehicles stop here (left of intersection)
};

// Crosswalk zones
export const CROSSWALK = {
  north: { x: 300, y: 275, w: 100, h: 20 },  // above intersection
  south: { x: 300, y: 405, w: 100, h: 20 },  // below intersection
  east:  { x: 405, y: 300, w: 20, h: 100 },  // right of intersection
  west:  { x: 275, y: 300, w: 20, h: 100 },  // left of intersection
};

// Traffic signal positions (visual)
export const SIGNAL_POS = {
  south: { x: 310, y: 290 }, // signal for southbound traffic (approach from north)
  north: { x: 390, y: 410 }, // signal for northbound traffic (approach from south)
  west:  { x: 410, y: 310 }, // signal for westbound traffic (approach from east)
  east:  { x: 290, y: 390 }, // signal for eastbound traffic (approach from west)
};

// Vehicle type specifications
export const VEHICLE_TYPES = {
  car:        { length: 28, width: 14, color: '#4a90d9', speed: 110 },
  bus:        { length: 48, width: 20, color: '#f5a623', speed: 80  },
  motorcycle: { length: 18, width: 10, color: '#7ed321', speed: 130 },
  truck:      { length: 44, width: 20, color: '#9b9b9b', speed: 85  },
  ambulance:  { length: 32, width: 16, color: '#ffffff', speed: 140 },
};

// Car color palette (randomized per vehicle)
export const CAR_COLORS = [
  '#4a90d9', '#d9534a', '#5cb85c', '#f0ad4e',
  '#9b59b6', '#1abc9c', '#e74c3c', '#3498db',
  '#2ecc71', '#e67e22',
];

// Signal phase constants
export const PHASES = {
  NS_GREEN:   'NS_GREEN',
  NS_YELLOW:  'NS_YELLOW',
  EW_GREEN:   'EW_GREEN',
  EW_YELLOW:  'EW_YELLOW',
  ALL_RED:    'ALL_RED',
  PEDESTRIAN: 'PEDESTRIAN',
  EMERGENCY:  'EMERGENCY',
};

// Timing constants (milliseconds)
export const TIMING = {
  FIXED_GREEN:       20000,  // 20s fixed green
  FIXED_YELLOW:       3000,  // 3s yellow
  ALL_RED_CLEARANCE:  2000,  // 2s all-red after yellow
  MIN_GREEN:          8000,  // 8s minimum green (safety)
  MAX_GREEN:         45000,  // 45s maximum green (fairness)
  PEDESTRIAN_CROSS:  10000,  // 10s pedestrian crossing
  MAX_PEDESTRIAN_WAIT: 60000, // 60s before mandatory pedestrian green
  EMERGENCY_YELLOW:   2000,  // 2s yellow before emergency preemption
  BRAKING_DISTANCE:    80,   // px: distance at which vehicle starts braking
  MIN_FOLLOWING_GAP:   12,   // px: minimum gap between vehicles
};

// Traffic density settings (vehicles per second per direction)
export const DENSITY = {
  low:    { rate: 0.12, label: 'Low' },
  medium: { rate: 0.25, label: 'Medium' },
  high:   { rate: 0.45, label: 'High' },
};

// Agent types
export const AGENT_TYPES = {
  FIXED:   'Fixed-Time',
  REFLEX:  'Simple Reflex',
  MODEL:   'Model-Based',
  UTILITY: 'Utility-Based',
};

// Direction pairs
export const NS_DIRECTIONS = ['south', 'north'];
export const EW_DIRECTIONS = ['west', 'east'];

// Opposite direction mapping
export const OPPOSITE = {
  south: 'north', north: 'south',
  east:  'west',  west:  'east',
};

// Simulation speed multipliers
export const SPEED_OPTIONS = [1, 2, 4];

// Vehicle type distribution weights
export const TYPE_WEIGHTS = {
  car:        0.60,
  motorcycle: 0.15,
  bus:        0.12,
  truck:      0.13,
};
