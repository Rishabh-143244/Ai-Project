// ============================================================
// ControlPanel.jsx — All simulation controls
// ============================================================

import { useState } from 'react';

const AGENT_OPTIONS = [
  { key: 'FIXED',   label: 'Fixed-Time',    desc: 'Baseline — fixed 20s cycle' },
  { key: 'REFLEX',  label: 'Simple Reflex', desc: 'IF-THEN rules on queue state' },
  { key: 'MODEL',   label: 'Model-Based',   desc: 'Internal model + trend tracking' },
  { key: 'UTILITY', label: 'Utility-Based', desc: 'Multi-criteria scoring function' },
];

const DENSITY_OPTIONS = [
  { key: 'low',    label: 'Low',    color: '#22c55e' },
  { key: 'medium', label: 'Medium', color: '#eab308' },
  { key: 'high',   label: 'High',   color: '#ef4444' },
];

const SPEED_OPTIONS = [
  { val: 1, label: '1×' },
  { val: 2, label: '2×' },
  { val: 4, label: '4×' },
];

function Btn({ children, onClick, variant = 'default', disabled = false, fullWidth = false }) {
  const styles = {
    default:   { background: '#2d2d44', color: '#e2e2e8', border: '1px solid #3a3a55' },
    primary:   { background: '#22c55e', color: '#fff', border: 'none' },
    danger:    { background: '#ef4444', color: '#fff', border: 'none' },
    warning:   { background: '#eab308', color: '#1a1a2e', border: 'none' },
    secondary: { background: '#3b82f6', color: '#fff', border: 'none' },
    ghost:     { background: 'transparent', color: '#9a9ab0', border: '1px solid #3a3a55' },
  };
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        ...styles[variant],
        padding: '7px 12px',
        borderRadius: 6,
        fontSize: 12,
        fontWeight: 600,
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.5 : 1,
        width: fullWidth ? '100%' : 'auto',
        fontFamily: 'inherit',
        transition: 'opacity 0.15s',
      }}
    >
      {children}
    </button>
  );
}

export default function ControlPanel({
  snapshot,
  onStart, onPause, onReset,
  onSpawnVehicle, onSpawnEmergency, onRequestPedestrian,
  onSetAgent, onSetDensity, onSetSpeed,
}) {
  const [pedSide, setPedSide] = useState('north');
  const isRunning = snapshot?.isRunning ?? false;
  const agentKey = snapshot?.agentKey ?? 'FIXED';
  const densityKey = snapshot?.densityKey ?? 'medium';
  const speedMult = snapshot?.speedMultiplier ?? 1;

  return (
    <div className="panel">
      <div className="panel-header">Simulation Controls</div>

      {/* Playback controls */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
        {!isRunning ? (
          <Btn onClick={onStart} variant="primary">▶ Start</Btn>
        ) : (
          <Btn onClick={onPause} variant="warning">⏸ Pause</Btn>
        )}
        <Btn onClick={onReset} variant="ghost">↺ Reset</Btn>
        <Btn onClick={onSpawnVehicle} variant="secondary">+ Spawn Vehicle</Btn>
        <Btn onClick={onSpawnEmergency} variant="danger" disabled={snapshot?.emergency?.active}>
          🚨 Spawn Emergency
        </Btn>
      </div>

      {/* Pedestrian request */}
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 12, flexWrap: 'wrap' }}>
        <select
          value={pedSide}
          onChange={e => setPedSide(e.target.value)}
          style={{
            background: '#2d2d44', color: '#e2e2e8',
            border: '1px solid #3a3a55', borderRadius: 6,
            padding: '6px 10px', fontSize: 12, fontFamily: 'inherit',
          }}
        >
          <option value="north">North Crosswalk</option>
          <option value="south">South Crosswalk</option>
          <option value="east">East Crosswalk</option>
          <option value="west">West Crosswalk</option>
        </select>
        <Btn onClick={() => onRequestPedestrian(pedSide)} variant="secondary">
          🚶 Request Crossing
        </Btn>
      </div>

      {/* Agent selection */}
      <div style={{ marginBottom: 12 }}>
        <div style={{ color: '#6b6b85', fontSize: 11, marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          Control Agent
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
          {AGENT_OPTIONS.map(opt => (
            <button
              key={opt.key}
              onClick={() => onSetAgent(opt.key)}
              style={{
                background: agentKey === opt.key ? '#1e3a5f' : '#1e1e30',
                border: `1px solid ${agentKey === opt.key ? '#3b82f6' : '#3a3a55'}`,
                borderRadius: 6,
                padding: '8px 10px',
                textAlign: 'left',
                cursor: 'pointer',
                transition: 'all 0.15s',
              }}
            >
              <div style={{ color: agentKey === opt.key ? '#60a5fa' : '#e2e2e8', fontSize: 12, fontWeight: 600 }}>
                {opt.label}
              </div>
              <div style={{ color: '#5a5a72', fontSize: 10 }}>{opt.desc}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Traffic density */}
      <div style={{ marginBottom: 12 }}>
        <div style={{ color: '#6b6b85', fontSize: 11, marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          Traffic Density
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          {DENSITY_OPTIONS.map(opt => (
            <button
              key={opt.key}
              onClick={() => onSetDensity(opt.key)}
              style={{
                flex: 1,
                background: densityKey === opt.key ? opt.color + '33' : '#1e1e30',
                border: `1px solid ${densityKey === opt.key ? opt.color : '#3a3a55'}`,
                borderRadius: 6,
                color: densityKey === opt.key ? opt.color : '#9a9ab0',
                padding: '7px',
                fontSize: 12,
                fontWeight: 600,
                cursor: 'pointer',
                fontFamily: 'inherit',
              }}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Simulation speed */}
      <div>
        <div style={{ color: '#6b6b85', fontSize: 11, marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          Simulation Speed
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          {SPEED_OPTIONS.map(opt => (
            <button
              key={opt.val}
              onClick={() => onSetSpeed(opt.val)}
              style={{
                flex: 1,
                background: speedMult === opt.val ? '#3b82f633' : '#1e1e30',
                border: `1px solid ${speedMult === opt.val ? '#3b82f6' : '#3a3a55'}`,
                borderRadius: 6,
                color: speedMult === opt.val ? '#3b82f6' : '#9a9ab0',
                padding: '7px',
                fontSize: 12,
                fontWeight: 600,
                cursor: 'pointer',
                fontFamily: 'inherit',
              }}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
