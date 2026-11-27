// ============================================================
// DecisionLog.jsx — Scrollable live decision log
// ============================================================

const TYPE_STYLES = {
  decision:   { color: '#60a5fa', bg: '#1e3a5f22' },
  emergency:  { color: '#f87171', bg: '#3f1f1f22' },
  pedestrian: { color: '#fb923c', bg: '#3f2a1022' },
  system:     { color: '#a78bfa', bg: '#2a1f3f22' },
  info:       { color: '#9a9ab0', bg: 'transparent' },
};

const PHASE_LABELS = {
  NS_GREEN:   '🟢 NS Green',
  NS_YELLOW:  '🟡 NS Yellow',
  EW_GREEN:   '🟢 EW Green',
  EW_YELLOW:  '🟡 EW Yellow',
  ALL_RED:    '🔴 All Red',
  PEDESTRIAN: '🚶 Pedestrian',
  EMERGENCY_NS: '🚨 Emerg NS',
  EMERGENCY_EW: '🚨 Emerg EW',
};

function LogEntry({ entry }) {
  const style = TYPE_STYLES[entry.type] || TYPE_STYLES.info;
  return (
    <div style={{
      borderLeft: `3px solid ${style.color}`,
      background: style.bg,
      borderRadius: '0 6px 6px 0',
      padding: '7px 10px',
      marginBottom: 6,
    }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}>
        <span style={{ color: style.color, fontSize: 11, fontWeight: 600 }}>
          [{entry.timeFmt}] {entry.agent}
        </span>
        {entry.newPhase && (
          <span style={{ color: '#6b6b85', fontSize: 10 }}>
            {PHASE_LABELS[entry.prevPhase] || entry.prevPhase} → {PHASE_LABELS[entry.newPhase] || entry.newPhase}
          </span>
        )}
      </div>

      {/* Decision detail */}
      {entry.type === 'decision' && (
        <div style={{ display: 'flex', gap: 12, marginBottom: 3, fontSize: 10 }}>
          <span style={{ color: '#6b6b85' }}>
            NS Queue: <strong style={{ color: '#e2e2e8' }}>{entry.nsQueue ?? '—'}</strong>
          </span>
          <span style={{ color: '#6b6b85' }}>
            EW Queue: <strong style={{ color: '#e2e2e8' }}>{entry.ewQueue ?? '—'}</strong>
          </span>
        </div>
      )}

      {/* Reason */}
      <div style={{ color: '#c0c0d0', fontSize: 11, lineHeight: 1.4 }}>
        {entry.reason}
      </div>
    </div>
  );
}

export default function DecisionLog({ snapshot }) {
  const logs = snapshot?.decisionLog || [];

  return (
    <div className="panel" style={{ height: '300px', display: 'flex', flexDirection: 'column' }}>
      <div className="panel-header">
        <span>Decision Log</span>
        <span style={{ fontSize: 11, color: '#6b6b85', fontWeight: 400 }}>
          {logs.length} entries
        </span>
      </div>
      <div style={{
        flex: 1,
        overflowY: 'auto',
        paddingRight: 4,
      }}>
        {logs.length === 0 ? (
          <div style={{ color: '#6b6b85', fontSize: 12, padding: '12px 0', textAlign: 'center' }}>
            Start the simulation to see agent decisions...
          </div>
        ) : (
          logs.map(entry => <LogEntry key={entry.id} entry={entry} />)
        )}
      </div>
    </div>
  );
}
