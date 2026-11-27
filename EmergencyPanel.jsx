// ============================================================
// EmergencyPanel.jsx — Emergency vehicle status display
// ============================================================

export default function EmergencyPanel({ snapshot }) {
  const em = snapshot?.emergency;
  if (!em || (em.status === 'none' || !em.status)) return null;

  const statusColors = {
    detected:     '#eab308',
    transitioning:'#f97316',
    active:       '#ef4444',
    clearing:     '#a78bfa',
    cleared:      '#22c55e',
  };

  const statusLabels = {
    detected:     '⚡ Detected — Initiating preemption',
    transitioning:'🔄 Transitioning signals safely',
    active:       '🚨 Emergency green active',
    clearing:     '✅ Vehicle passed — restoring normal control',
    cleared:      '✅ Emergency cleared — traffic resumed',
  };

  const color = statusColors[em.status] || '#6b6b85';

  return (
    <div style={{
      background: '#1e1010',
      border: `1px solid ${color}66`,
      borderRadius: 8,
      padding: '12px',
      marginBottom: 8,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
        <div style={{
          width: 10, height: 10, borderRadius: '50%',
          background: color,
          boxShadow: `0 0 8px ${color}`,
          animation: em.status === 'active' ? 'pulse 1s infinite' : 'none',
        }} />
        <span style={{ color, fontWeight: 700, fontSize: 13 }}>Emergency Vehicle Alert</span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, fontSize: 12 }}>
        <div>
          <div style={{ color: '#6b6b85' }}>Direction</div>
          <div style={{ color: '#e2e2e8', fontWeight: 600, textTransform: 'uppercase' }}>
            {em.direction || '—'} Approach
          </div>
        </div>
        <div>
          <div style={{ color: '#6b6b85' }}>Status</div>
          <div style={{ color, fontWeight: 600 }}>
            {statusLabels[em.status] || em.status}
          </div>
        </div>
      </div>
    </div>
  );
}
