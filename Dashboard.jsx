// ============================================================
// Dashboard.jsx — Main simulation page
// ============================================================

import IntersectionCanvas from '../components/IntersectionCanvas.jsx';
import SignalStatusPanel from '../components/SignalStatusPanel.jsx';
import MetricsPanel from '../components/MetricsPanel.jsx';
import ControlPanel from '../components/ControlPanel.jsx';
import DecisionLog from '../components/DecisionLog.jsx';
import EmergencyPanel from '../components/EmergencyPanel.jsx';

export default function Dashboard({
  engineRef, snapshot,
  onStart, onPause, onReset,
  onSpawnVehicle, onSpawnEmergency, onRequestPedestrian,
  onSetAgent, onSetDensity, onSetSpeed,
}) {
  return (
    <div style={{ padding: '16px', maxWidth: 1600, margin: '0 auto' }}>

      {/* Page title */}
      <div style={{ marginBottom: 16 }}>
        <h1 style={{ color: '#e2e2e8', fontSize: 20, fontWeight: 700, margin: 0 }}>
          Live Intersection Simulation
        </h1>
        <p style={{ color: '#6b6b85', fontSize: 13, margin: '4px 0 0' }}>
          Four-way urban intersection · Agent-based traffic control
        </p>
      </div>

      {/* Main grid: canvas left, panels right */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 2fr) minmax(300px, 1fr)',
        gap: 16,
        alignItems: 'start',
      }}>

        {/* Left column */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>

          {/* Emergency alert (if active) */}
          <EmergencyPanel snapshot={snapshot} />

          {/* Intersection canvas */}
          <div style={{
            background: '#252538',
            borderRadius: 10,
            border: '1px solid #3a3a55',
            padding: 10,
            overflow: 'hidden',
          }}>
            <IntersectionCanvas engineRef={engineRef} />
          </div>

          {/* Control panel */}
          <ControlPanel
            snapshot={snapshot}
            onStart={onStart}
            onPause={onPause}
            onReset={onReset}
            onSpawnVehicle={onSpawnVehicle}
            onSpawnEmergency={onSpawnEmergency}
            onRequestPedestrian={onRequestPedestrian}
            onSetAgent={onSetAgent}
            onSetDensity={onSetDensity}
            onSetSpeed={onSetSpeed}
          />
        </div>

        {/* Right column */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <SignalStatusPanel snapshot={snapshot} />
          <MetricsPanel snapshot={snapshot} />
          <DecisionLog snapshot={snapshot} />
          <AgentStatePanel snapshot={snapshot} />
        </div>
      </div>
    </div>
  );
}

// ── Agent internal state panel ───────────────────────────────

function AgentStatePanel({ snapshot }) {
  if (!snapshot?.agentState) return null;
  const state = snapshot.agentState;
  const scores = snapshot.agentScores;

  return (
    <div className="panel">
      <div className="panel-header">Agent Internal State</div>
      <div style={{ fontSize: 12, color: '#9a9ab0', marginBottom: 8 }}>
        <strong style={{ color: '#3b82f6' }}>{snapshot.agentName}</strong>
      </div>

      {/* Current decision */}
      {state.currentDecision && (
        <div style={{
          background: '#1e2a3a', borderRadius: 6, padding: '8px 10px', marginBottom: 8,
          color: '#c0d4e8', fontSize: 11, lineHeight: 1.5,
          borderLeft: '3px solid #3b82f6',
        }}>
          {state.currentDecision}
        </div>
      )}

      {/* Model-based specific: trend, congestion */}
      {state.trend && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 8 }}>
          {[['NS Trend', state.trend.ns], ['EW Trend', state.trend.ew],
            ['NS Congestion', state.congestion?.ns], ['EW Congestion', state.congestion?.ew]].map(([lbl, val]) => (
            <div key={lbl} style={{ background: '#1e1e30', borderRadius: 6, padding: '6px 8px' }}>
              <div style={{ color: '#6b6b85', fontSize: 10 }}>{lbl}</div>
              <div style={{
                color: val === 'increasing' || val === 'high' ? '#ef4444' :
                       val === 'decreasing' || val === 'low' ? '#22c55e' : '#eab308',
                fontSize: 12, fontWeight: 600, textTransform: 'capitalize',
              }}>
                {val || '—'}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Utility scores */}
      {scores && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
          {Object.entries(scores).map(([k, v]) => (
            <div key={k} style={{ background: '#1e1e30', borderRadius: 6, padding: '6px 8px' }}>
              <div style={{ color: '#6b6b85', fontSize: 10 }}>{k.replace('_', ' ')} Score</div>
              <div style={{ color: '#60a5fa', fontSize: 14, fontWeight: 700 }}>
                {typeof v === 'number' ? v.toFixed(3) : v}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Rules list (reflex) */}
      {state.rules && (
        <div style={{ marginTop: 6 }}>
          {state.rules.map((r, i) => (
            <div key={i} style={{ color: '#6b6b85', fontSize: 10, padding: '2px 0', borderBottom: '1px solid #2a2a3d' }}>
              {r}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
