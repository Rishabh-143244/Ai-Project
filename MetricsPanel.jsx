// ============================================================
// MetricsPanel.jsx — Live metrics display
// All values come from real simulation calculations.
// ============================================================

function MetricCard({ label, value, unit, color, hint }) {
  return (
    <div style={{
      background: '#1e1e30',
      border: '1px solid #3a3a55',
      borderRadius: 8,
      padding: '10px 12px',
    }}>
      <div style={{ color: '#6b6b85', fontSize: 11, marginBottom: 4 }}>{label}</div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 4 }}>
        <span style={{ color: color || '#e2e2e8', fontSize: 20, fontWeight: 700 }}>
          {value}
        </span>
        {unit && <span style={{ color: '#6b6b85', fontSize: 12 }}>{unit}</span>}
      </div>
      {hint && <div style={{ color: '#5a5a72', fontSize: 10, marginTop: 2 }}>{hint}</div>}
    </div>
  );
}

function EfficiencyBar({ score }) {
  const color = score >= 70 ? '#22c55e' : score >= 40 ? '#eab308' : '#ef4444';
  return (
    <div style={{ padding: '10px 12px', background: '#1e1e30', borderRadius: 8, border: '1px solid #3a3a55' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
        <span style={{ color: '#6b6b85', fontSize: 11 }}>Intersection Efficiency</span>
        <span style={{ color, fontWeight: 700, fontSize: 14 }}>{score}/100</span>
      </div>
      <div style={{ background: '#2d2d44', borderRadius: 4, height: 8 }}>
        <div style={{ width: `${score}%`, height: '100%', background: color, borderRadius: 4, transition: 'width 0.5s' }} />
      </div>
      <div style={{ color: '#5a5a72', fontSize: 10, marginTop: 4 }}>
        Throughput + Wait Time + Queue + Pedestrian
      </div>
    </div>
  );
}

export default function MetricsPanel({ snapshot }) {
  if (!snapshot) return null;
  const m = snapshot.metrics || {};

  const waitColor = m.avgWaitingTimeSec < 15 ? '#22c55e' :
                    m.avgWaitingTimeSec < 30 ? '#eab308' : '#ef4444';
  const queueColor = m.avgQueueLength < 3 ? '#22c55e' :
                     m.avgQueueLength < 7 ? '#eab308' : '#ef4444';

  return (
    <div className="panel">
      <div className="panel-header">Live Traffic Metrics</div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <MetricCard
          label="Vehicles Processed"
          value={m.vehiclesProcessed ?? 0}
          color="#3b82f6"
          hint="Total through intersection"
        />
        <MetricCard
          label="Throughput"
          value={m.throughputPerMinute ?? 0}
          unit="veh/min"
          color="#8b5cf6"
          hint="Vehicles in last 60s"
        />
        <MetricCard
          label="Avg Wait Time"
          value={(m.avgWaitingTimeSec ?? 0).toFixed(1)}
          unit="sec"
          color={waitColor}
          hint="Average vehicle wait"
        />
        <MetricCard
          label="Avg Queue Length"
          value={(m.avgQueueLength ?? 0).toFixed(1)}
          unit="veh"
          color={queueColor}
          hint="Vehicles waiting (avg)"
        />
        <MetricCard
          label="Pedestrian Wait"
          value={(m.pedestrianAvgWaitSec ?? 0).toFixed(1)}
          unit="sec"
          color="#f97316"
          hint={`${m.pedestriansCrossed ?? 0} pedestrians crossed`}
        />
        <MetricCard
          label="Emergency Served"
          value={m.emergencyVehiclesServed ?? 0}
          color="#ef4444"
          hint={
            m.avgEmergencyResponseSec > 0
              ? `Avg response: ${(m.avgEmergencyResponseSec).toFixed(1)}s`
              : 'No emergency vehicles yet'
          }
        />
      </div>

      <div style={{ marginTop: 8 }}>
        <EfficiencyBar score={m.intersectionEfficiency ?? 0} />
      </div>

      <div style={{
        marginTop: 8, padding: '8px 12px',
        background: '#1a1a28', borderRadius: 6,
        color: '#6b6b85', fontSize: 11,
      }}>
        Sim Time: <strong style={{ color: '#9a9ab0' }}>{snapshot.simTimeFmt || '00:00'}</strong>
        {' '} · Agent: <strong style={{ color: '#3b82f6' }}>{snapshot.agentName || '—'}</strong>
      </div>
    </div>
  );
}
