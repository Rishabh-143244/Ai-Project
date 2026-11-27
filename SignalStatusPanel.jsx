// ============================================================
// SignalStatusPanel.jsx — Shows all 4 signal states + queues
// ============================================================

import { PHASES } from '../simulation/constants.js';

const DIRECTION_LABELS = {
  north: { label: 'North', sub: '(Southbound)', icon: '↓' },
  south: { label: 'South', sub: '(Northbound)', icon: '↑' },
  east:  { label: 'East',  sub: '(Westbound)',  icon: '←' },
  west:  { label: 'West',  sub: '(Eastbound)',  icon: '→' },
};

function SignalLight({ color }) {
  const colors = {
    red:    { active: '#ef4444', glow: '#ff000066' },
    yellow: { active: '#eab308', glow: '#ffcc0066' },
    green:  { active: '#22c55e', glow: '#00ff4466' },
  };
  const c = colors[color] || colors.red;
  const dimRed    = color === 'red'    ? c.active : '#3d1515';
  const dimYellow = color === 'yellow' ? c.active : '#3d3000';
  const dimGreen  = color === 'green'  ? c.active : '#0d2d16';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', alignItems: 'center' }}>
      <div style={{ width: 14, height: 14, borderRadius: '50%', background: dimRed,
        boxShadow: color === 'red' ? `0 0 8px ${c.glow}` : 'none' }} />
      <div style={{ width: 14, height: 14, borderRadius: '50%', background: dimYellow,
        boxShadow: color === 'yellow' ? `0 0 8px ${c.glow}` : 'none' }} />
      <div style={{ width: 14, height: 14, borderRadius: '50%', background: dimGreen,
        boxShadow: color === 'green' ? `0 0 8px ${c.glow}` : 'none' }} />
    </div>
  );
}

function DirectionCard({ direction, light, timeRemaining, phaseDuration, queue, waiting }) {
  const info = DIRECTION_LABELS[direction];
  const pct = phaseDuration > 0 ? Math.max(0, timeRemaining / phaseDuration * 100) : 0;

  const barColor = light === 'green' ? '#22c55e' : light === 'yellow' ? '#eab308' : '#ef4444';

  return (
    <div style={{
      background: '#1e1e30',
      border: `1px solid ${light === 'green' ? '#22c55e44' : light === 'yellow' ? '#eab30844' : '#ef444444'}`,
      borderRadius: 8,
      padding: '10px 12px',
      display: 'flex',
      flexDirection: 'column',
      gap: 6,
    }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <div style={{ color: '#e2e2e8', fontWeight: 600, fontSize: 13 }}>
            {info.icon} {info.label}
          </div>
          <div style={{ color: '#6b6b85', fontSize: 11 }}>{info.sub}</div>
        </div>
        <SignalLight color={light} />
      </div>

      {/* Timer bar */}
      <div style={{ background: '#2d2d44', borderRadius: 4, height: 4, overflow: 'hidden' }}>
        <div style={{
          width: `${pct}%`,
          height: '100%',
          background: barColor,
          transition: 'width 0.3s ease',
        }} />
      </div>

      {/* Stats */}
      <div style={{ display: 'flex', gap: 12, fontSize: 11 }}>
        <div>
          <div style={{ color: '#6b6b85' }}>Time Left</div>
          <div style={{ color: '#e2e2e8', fontWeight: 500 }}>
            {(timeRemaining / 1000).toFixed(0)}s
          </div>
        </div>
        <div>
          <div style={{ color: '#6b6b85' }}>Queue</div>
          <div style={{ color: '#e2e2e8', fontWeight: 500 }}>{queue}</div>
        </div>
        <div>
          <div style={{ color: '#6b6b85' }}>Waiting</div>
          <div style={{ color: '#e2e2e8', fontWeight: 500 }}>{waiting}</div>
        </div>
        <div>
          <div style={{ color: '#6b6b85' }}>Status</div>
          <div style={{
            color: light === 'green' ? '#22c55e' : light === 'yellow' ? '#eab308' : '#ef4444',
            fontWeight: 600, textTransform: 'uppercase', fontSize: 10,
          }}>
            {light}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function SignalStatusPanel({ snapshot }) {
  if (!snapshot) return null;
  const { signals, queues, waitingCounts } = snapshot;
  if (!signals?.lights) return null;

  const phaseLabel = {
    [PHASES.NS_GREEN]:   'NS Green Phase',
    [PHASES.NS_YELLOW]:  'NS Yellow — Transitioning',
    [PHASES.EW_GREEN]:   'EW Green Phase',
    [PHASES.EW_YELLOW]:  'EW Yellow — Transitioning',
    [PHASES.ALL_RED]:    'All Red Clearance',
    [PHASES.PEDESTRIAN]: 'Pedestrian Phase',
    'EMERGENCY_NS':      '🚨 Emergency NS',
    'EMERGENCY_EW':      '🚨 Emergency EW',
  }[signals.phase] || signals.phase;

  return (
    <div className="panel">
      <div className="panel-header">
        <span>Signal Status</span>
        <span style={{ fontSize: 12, color: '#9a9ab0', fontWeight: 400 }}>{phaseLabel}</span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        {['north', 'south', 'east', 'west'].map(dir => (
          <DirectionCard
            key={dir}
            direction={dir}
            light={signals.lights[dir]}
            timeRemaining={signals.timeRemaining}
            phaseDuration={signals.phaseDuration}
            queue={queues?.[dir] ?? 0}
            waiting={waitingCounts?.[dir] ?? 0}
          />
        ))}
      </div>
    </div>
  );
}
