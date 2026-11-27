// ============================================================
// IntersectionCanvas.jsx — Canvas-based intersection renderer
// Renders roads, signals, vehicles, and pedestrians at 60fps.
// Reads directly from engine ref for smooth animation.
// ============================================================

import { useRef, useEffect } from 'react';
import { INTERSECTION, LANE_CENTER, STOP_LINE, SIGNAL_POS, CROSSWALK } from '../simulation/constants.js';

const W = 700, H = 700;

// ── Color palette ─────────────────────────────────────────
const COLORS = {
  grass:      '#1a2e1a',
  asphalt:    '#3a3a3a',
  intersection:'#404040',
  centerLine: '#ffffff',
  stopLine:   '#ffffff',
  crosswalk:  '#efefef',
  sidewalk:   '#5a5a5a',
  sky:        '#1e1e2e',
};

export default function IntersectionCanvas({ engineRef }) {
  const canvasRef = useRef(null);
  const rafRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    function render() {
      const engine = engineRef.current;
      ctx.clearRect(0, 0, W, H);

      drawBackground(ctx);
      drawRoads(ctx);
      drawLaneMarkings(ctx);
      drawCrosswalks(ctx);
      drawStopLines(ctx);

      if (engine) {
        const { vehicles, pedestrians, signals, emergency } = engine.getEntities();
        drawSignals(ctx, signals);
        drawPedestrians(ctx, pedestrians);
        drawVehicles(ctx, vehicles);
        if (emergency?.active) drawEmergencyFlash(ctx, emergency);
      } else {
        drawSignals(ctx, {
          lights: { north: 'red', south: 'red', east: 'green', west: 'green' },
        });
      }

      rafRef.current = requestAnimationFrame(render);
    }

    rafRef.current = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafRef.current);
  }, [engineRef]);

  return (
    <canvas
      ref={canvasRef}
      width={W}
      height={H}
      style={{ width: '100%', height: 'auto', display: 'block', borderRadius: '8px' }}
    />
  );
}

// ── Drawing functions ─────────────────────────────────────

function drawBackground(ctx) {
  // Dark grass/urban background
  ctx.fillStyle = COLORS.grass;
  ctx.fillRect(0, 0, W, H);

  // Sidewalk corners
  ctx.fillStyle = '#3d3d3d';
  // NW corner
  ctx.fillRect(0, 0, INTERSECTION.LEFT, INTERSECTION.TOP);
  // NE corner
  ctx.fillRect(INTERSECTION.RIGHT, 0, W - INTERSECTION.RIGHT, INTERSECTION.TOP);
  // SW corner
  ctx.fillRect(0, INTERSECTION.BOTTOM, INTERSECTION.LEFT, H - INTERSECTION.BOTTOM);
  // SE corner
  ctx.fillRect(INTERSECTION.RIGHT, INTERSECTION.BOTTOM, W - INTERSECTION.RIGHT, H - INTERSECTION.BOTTOM);
}

function drawRoads(ctx) {
  ctx.fillStyle = COLORS.asphalt;
  // North road
  ctx.fillRect(INTERSECTION.LEFT, 0, 100, INTERSECTION.TOP);
  // South road
  ctx.fillRect(INTERSECTION.LEFT, INTERSECTION.BOTTOM, 100, H - INTERSECTION.BOTTOM);
  // East road
  ctx.fillRect(INTERSECTION.RIGHT, INTERSECTION.TOP, W - INTERSECTION.RIGHT, 100);
  // West road
  ctx.fillRect(0, INTERSECTION.TOP, INTERSECTION.LEFT, 100);
  // Intersection box
  ctx.fillStyle = COLORS.intersection;
  ctx.fillRect(INTERSECTION.LEFT, INTERSECTION.TOP, 100, 100);
}

function drawLaneMarkings(ctx) {
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 2;
  ctx.setLineDash([20, 15]);

  // Center line of N-S road (at x=350)
  ctx.beginPath();
  ctx.moveTo(350, 0);
  ctx.lineTo(350, INTERSECTION.TOP);
  ctx.moveTo(350, INTERSECTION.BOTTOM);
  ctx.lineTo(350, H);
  ctx.stroke();

  // Center line of E-W road (at y=350)
  ctx.beginPath();
  ctx.moveTo(0, 350);
  ctx.lineTo(INTERSECTION.LEFT, 350);
  ctx.moveTo(INTERSECTION.RIGHT, 350);
  ctx.lineTo(W, 350);
  ctx.stroke();

  ctx.setLineDash([]);
}

function drawCrosswalks(ctx) {
  ctx.fillStyle = COLORS.crosswalk;
  const stripeW = 10;
  const gap = 7;

  // North crosswalk (horizontal stripes, y=275-295)
  for (let x = INTERSECTION.LEFT + 2; x < INTERSECTION.RIGHT - 2; x += stripeW + gap) {
    ctx.fillRect(x, 275, stripeW, 20);
  }
  // South crosswalk (y=405-425)
  for (let x = INTERSECTION.LEFT + 2; x < INTERSECTION.RIGHT - 2; x += stripeW + gap) {
    ctx.fillRect(x, 405, stripeW, 20);
  }
  // East crosswalk (vertical stripes, x=405-425)
  for (let y = INTERSECTION.TOP + 2; y < INTERSECTION.BOTTOM - 2; y += stripeW + gap) {
    ctx.fillRect(405, y, 20, stripeW);
  }
  // West crosswalk (x=275-295)
  for (let y = INTERSECTION.TOP + 2; y < INTERSECTION.BOTTOM - 2; y += stripeW + gap) {
    ctx.fillRect(275, y, 20, stripeW);
  }
}

function drawStopLines(ctx) {
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.setLineDash([]);

  // Southbound stop line (top of intersection, left lane)
  ctx.beginPath();
  ctx.moveTo(INTERSECTION.LEFT, STOP_LINE.south);
  ctx.lineTo(350, STOP_LINE.south);
  ctx.stroke();

  // Northbound stop line (bottom of intersection, right lane)
  ctx.beginPath();
  ctx.moveTo(350, STOP_LINE.north);
  ctx.lineTo(INTERSECTION.RIGHT, STOP_LINE.north);
  ctx.stroke();

  // Westbound stop line (right of intersection, top lane)
  ctx.beginPath();
  ctx.moveTo(STOP_LINE.west, INTERSECTION.TOP);
  ctx.lineTo(STOP_LINE.west, 350);
  ctx.stroke();

  // Eastbound stop line (left of intersection, bottom lane)
  ctx.beginPath();
  ctx.moveTo(STOP_LINE.east, 350);
  ctx.lineTo(STOP_LINE.east, INTERSECTION.BOTTOM);
  ctx.stroke();
}

function drawSignals(ctx, signals) {
  if (!signals?.lights) return;
  const { lights } = signals;

  // south signal (controls southbound traffic — approach from north)
  drawSignalPole(ctx, SIGNAL_POS.south.x, SIGNAL_POS.south.y, lights.north);
  // north signal (controls northbound traffic — approach from south)
  drawSignalPole(ctx, SIGNAL_POS.north.x, SIGNAL_POS.north.y, lights.south);
  // west signal (controls westbound — approach from east)
  drawSignalPole(ctx, SIGNAL_POS.west.x, SIGNAL_POS.west.y, lights.east);
  // east signal (controls eastbound — approach from west)
  drawSignalPole(ctx, SIGNAL_POS.east.x, SIGNAL_POS.east.y, lights.west);

  // Direction labels near signals
  ctx.font = '9px monospace';
  ctx.fillStyle = '#aaa';
  ctx.textAlign = 'center';
  ctx.fillText('↓', SIGNAL_POS.south.x, SIGNAL_POS.south.y - 22);
  ctx.fillText('↑', SIGNAL_POS.north.x, SIGNAL_POS.north.y + 32);
  ctx.fillText('←', SIGNAL_POS.west.x + 25, SIGNAL_POS.west.y);
  ctx.fillText('→', SIGNAL_POS.east.x - 25, SIGNAL_POS.east.y);
}

function drawSignalPole(ctx, x, y, color) {
  const W2 = 10, H2 = 26, R = 4;
  // Pole
  ctx.strokeStyle = '#555';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y + H2 / 2);
  ctx.lineTo(x, y + H2 / 2 + 10);
  ctx.stroke();

  // Housing
  ctx.fillStyle = '#222';
  ctx.beginPath();
  ctx.roundRect(x - W2 / 2, y - H2 / 2, W2, H2, 2);
  ctx.fill();

  // Red
  const rColor = color === 'red' ? '#ff3333' : '#330000';
  ctx.fillStyle = rColor;
  ctx.beginPath();
  ctx.arc(x, y - H2 / 2 + R + 1, R - 1, 0, Math.PI * 2);
  ctx.fill();
  if (color === 'red') {
    ctx.shadowColor = '#ff0000';
    ctx.shadowBlur = 8;
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  // Yellow
  const yColor = color === 'yellow' ? '#ffcc00' : '#332200';
  ctx.fillStyle = yColor;
  ctx.beginPath();
  ctx.arc(x, y, R - 1, 0, Math.PI * 2);
  ctx.fill();
  if (color === 'yellow') {
    ctx.shadowColor = '#ffcc00';
    ctx.shadowBlur = 8;
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  // Green
  const gColor = color === 'green' ? '#00ff66' : '#003311';
  ctx.fillStyle = gColor;
  ctx.beginPath();
  ctx.arc(x, y + H2 / 2 - R - 1, R - 1, 0, Math.PI * 2);
  ctx.fill();
  if (color === 'green') {
    ctx.shadowColor = '#00ff66';
    ctx.shadowBlur = 8;
    ctx.fill();
    ctx.shadowBlur = 0;
  }
}

function drawVehicles(ctx, vehicles) {
  for (const v of vehicles) {
    if (v.state === 'exited') continue;
    drawVehicle(ctx, v);
  }
}

function drawVehicle(ctx, v) {
  const { x, y, direction, type, length, width, color, isEmergency, speed, sirensOn } = v;

  const angle = { north: -Math.PI / 2, south: Math.PI / 2, west: Math.PI, east: 0 }[direction];

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // Shadow
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 4;
  ctx.shadowOffsetX = 2;
  ctx.shadowOffsetY = 2;

  // Body
  ctx.fillStyle = color;
  if (type === 'bus') {
    drawBusShape(ctx, length, width);
  } else if (type === 'truck') {
    drawTruckShape(ctx, length, width);
  } else if (type === 'motorcycle') {
    drawMotorcycleShape(ctx, length, width);
  } else {
    drawCarShape(ctx, length, width, color);
  }

  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;

  // Emergency: red flashing cross / siren
  if (isEmergency) {
    // White body already set via color = '#fff'
    // Red cross on top
    ctx.fillStyle = '#ff2222';
    ctx.fillRect(-3, -width / 2 + 3, 6, width - 6);
    ctx.fillRect(-length / 4, -3, length / 2, 6);

    // Flashing siren (alternating blue/red)
    const siren = Date.now() % 600 < 300 ? '#3399ff' : '#ff2222';
    ctx.fillStyle = siren;
    ctx.beginPath();
    ctx.arc(-length / 2 + 4, 0, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = siren === '#3399ff' ? '#ff2222' : '#3399ff';
    ctx.beginPath();
    ctx.arc(length / 2 - 4, 0, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawCarShape(ctx, length, width, color) {
  // Body
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(-length / 2, -width / 2, length, width, 3);
  ctx.fill();

  // Windshield (front)
  ctx.fillStyle = 'rgba(100, 180, 220, 0.75)';
  ctx.fillRect(length / 2 - 10, -width / 2 + 2, 8, width - 4);

  // Rear window
  ctx.fillStyle = 'rgba(80, 150, 180, 0.6)';
  ctx.fillRect(-length / 2 + 2, -width / 2 + 2, 7, width - 4);

  // Headlights
  ctx.fillStyle = '#ffffaa';
  ctx.fillRect(length / 2 - 2, -width / 2 + 1, 2, 3);
  ctx.fillRect(length / 2 - 2, width / 2 - 4, 2, 3);

  // Roof
  ctx.fillStyle = adjustBrightness(color, -30);
  ctx.beginPath();
  ctx.roundRect(-length / 2 + 8, -width / 2 + 2, length - 18, width - 4, 2);
  ctx.fill();
}

function drawBusShape(ctx, length, width) {
  ctx.fillStyle = '#f5a623';
  ctx.beginPath();
  ctx.roundRect(-length / 2, -width / 2, length, width, 2);
  ctx.fill();

  // Windows
  ctx.fillStyle = 'rgba(100, 180, 220, 0.6)';
  for (let i = -length / 2 + 6; i < length / 2 - 10; i += 9) {
    ctx.fillRect(i, -width / 2 + 3, 7, width - 6);
  }

  // Front
  ctx.fillStyle = '#cc8800';
  ctx.fillRect(length / 2 - 6, -width / 2, 6, width);
}

function drawTruckShape(ctx, length, width) {
  // Cab
  ctx.fillStyle = '#8a8a8a';
  ctx.beginPath();
  ctx.roundRect(length / 2 - 14, -width / 2, 14, width, 2);
  ctx.fill();

  // Trailer
  ctx.fillStyle = '#c0c0c0';
  ctx.beginPath();
  ctx.roundRect(-length / 2, -width / 2 + 1, length - 14, width - 2, 1);
  ctx.fill();

  // Trailer lines
  ctx.strokeStyle = '#999';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(-length / 2 + 4, 0);
  ctx.lineTo(length / 2 - 16, 0);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawMotorcycleShape(ctx, length, width) {
  ctx.fillStyle = '#7ed321';
  ctx.beginPath();
  ctx.ellipse(0, 0, length / 2, width / 2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Rider dot
  ctx.fillStyle = '#333';
  ctx.beginPath();
  ctx.arc(2, 0, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawPedestrians(ctx, pedestrians) {
  for (const p of pedestrians) {
    drawPedestrian(ctx, p);
  }
}

function drawPedestrian(ctx, p) {
  ctx.save();
  ctx.translate(p.x, p.y);

  // Body
  ctx.fillStyle = p.color;
  ctx.beginPath();
  ctx.arc(0, 0, p.size, 0, Math.PI * 2);
  ctx.fill();

  // Head (small dot)
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(0, -p.size - 2, p.size * 0.6, 0, Math.PI * 2);
  ctx.fill();

  if (p.state === 'waiting') {
    // Waiting indicator
    ctx.fillStyle = 'rgba(255,255,100,0.8)';
    ctx.font = '8px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⏳', 0, -p.size - 10);
  }

  ctx.restore();
}

function drawEmergencyFlash(ctx, emergency) {
  // Pulsing red border on canvas
  const alpha = 0.15 + 0.1 * Math.sin(Date.now() / 150);
  ctx.fillStyle = `rgba(255, 50, 50, ${alpha})`;
  ctx.fillRect(0, 0, W, H);

  // Alert text
  ctx.fillStyle = `rgba(255, 80, 80, ${0.8 + 0.2 * Math.sin(Date.now() / 200)})`;
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`🚨 EMERGENCY — ${emergency.direction?.toUpperCase()} APPROACH`, W / 2, 20);
}

function adjustBrightness(hex, amount) {
  const num = parseInt(hex.replace('#', ''), 16);
  const r = Math.min(255, Math.max(0, (num >> 16) + amount));
  const g = Math.min(255, Math.max(0, ((num >> 8) & 0xff) + amount));
  const b = Math.min(255, Math.max(0, (num & 0xff) + amount));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}
