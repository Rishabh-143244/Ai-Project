// ============================================================
// AgentDetails.jsx — Explains all 4 agents with algorithm details
// ============================================================

const agents = [
  {
    key: 'FIXED',
    name: 'Fixed-Time Agent',
    color: '#94a3b8',
    icon: '⏱',
    type: 'Baseline',
    summary: 'Cycles through preset signal timings regardless of traffic conditions.',
    howItWorks: [
      'NS Green phase runs for exactly 20 seconds.',
      'Yellow transition lasts 3 seconds.',
      'EW Green phase runs for exactly 20 seconds.',
      'Yellow transition lasts 3 seconds.',
      'Cycle repeats continuously — no observation of traffic.',
    ],
    pros: ['Simple, predictable, easy to maintain.', 'No sensing hardware required.', 'Completely deterministic behavior.'],
    cons: ['Wastes green time when roads are empty.', 'Cannot respond to uneven traffic load.', 'Poor performance during peak or off-peak hours.'],
    pseudocode: `EVERY PHASE EXPIRY:
  IF current == NS_GREEN → switch to EW_GREEN
  IF current == EW_GREEN → switch to NS_GREEN
  Duration: always 20 seconds (fixed)`,
  },
  {
    key: 'REFLEX',
    name: 'Simple Reflex Agent',
    color: '#60a5fa',
    icon: '⚡',
    type: 'Reactive',
    summary: 'Applies IF-THEN rules based on current observed queue lengths. No memory of past states.',
    howItWorks: [
      'Observes current queue length for each direction every tick.',
      'Rule 1: If emergency detected → yield to emergency preemption.',
      'Rule 2: If current direction queue ≥ 5 and max green not reached → extend green.',
      'Rule 3: If other direction has ≥ 6 vehicles and current has ≤ 1 (after min 8s) → switch early.',
      'Rule 4: On normal expiry → switch to other direction.',
      'Rules 5–7 mirror Rules 2–4 for the other green direction.',
    ],
    pros: ['Reacts to current traffic — better than fixed.', 'Simple rules, easy to debug and explain.', 'Can prevent needless red time.'],
    cons: ['No memory — cannot predict future traffic.', 'May oscillate if both sides have equal queue.', 'Thresholds are hand-tuned.'],
    pseudocode: `OBSERVE: nsQueue, ewQueue

IF phase == NS_GREEN:
  IF nsQueue >= 5 AND elapsed < MAX_GREEN:
    EXTEND NS_GREEN
  IF ewQueue >= 6 AND nsQueue <= 1 AND elapsed >= 8s:
    SWITCH to EW_GREEN
  IF timeRemaining <= 0:
    SWITCH to EW_GREEN`,
  },
  {
    key: 'MODEL',
    name: 'Model-Based Agent',
    color: '#a78bfa',
    icon: '🧠',
    type: 'Predictive',
    summary: 'Maintains an internal model tracking queue history, arrival trends, and congestion levels.',
    howItWorks: [
      'Stores the last 10 queue observations for each direction.',
      'Computes trend: "increasing", "stable", or "decreasing" by comparing early vs late history halves.',
      'Estimates arrival rate (vehicles/sec) from queue growth over time.',
      'Classifies congestion: "low" (< 4), "medium" (4–8), "high" (> 8 vehicles waiting).',
      'Uses trend + congestion to decide green duration (adaptive allocation).',
      'Makes proactive switches when other direction is building fast and current is draining.',
    ],
    pros: ['Anticipates traffic rather than just reacting.', 'Allocates green time proportionally to demand.', 'Handles bursty traffic better than reflex.'],
    cons: ['More complex logic — harder to verify.', 'Historical model may lag during sudden changes.', 'Estimation can be wrong if traffic is irregular.'],
    pseudocode: `INTERNAL MODEL:
  queueHistory[dir] = last 10 observations
  trend = compare(first_half, second_half)
  congestion = classify(currentQueue)
  arrivalRate = queueGrowth / time

DECISION:
  IF trend[other] == increasing AND congestion[other] == high:
    SWITCH EARLY (proactive)
  ELSE IF trend[current] == increasing:
    EXTEND green by estimated need
  ELSE:
    SWITCH on expiry with adaptive duration`,
  },
  {
    key: 'UTILITY',
    name: 'Utility-Based Agent',
    color: '#34d399',
    icon: '📊',
    type: 'Optimizing',
    summary: 'Scores each possible signal phase using a multi-criteria utility function and selects the highest-scoring valid phase.',
    howItWorks: [
      'For each candidate phase (NS_GREEN, EW_GREEN), computes a utility score.',
      'Utility = (vehicle demand × 0.30) + (wait time × 0.25) + (pedestrian fairness × 0.15) + (emergency priority × 0.20) + (congestion reduction × 0.10) − unfairness penalty.',
      'Vehicle demand score: normalized queue length (0–15 vehicles).',
      'Wait time score: normalized average wait (0–60 seconds).',
      'Pedestrian fairness: reduces score if pedestrians have waited > 30 seconds.',
      'Selects phase with higher utility score, subject to minimum green time safety constraint.',
      'Estimates green duration proportional to vehicle demand score.',
    ],
    pros: ['Considers multiple factors simultaneously.', 'Transparent and configurable via weights.', 'Naturally balances competing objectives.'],
    cons: ['Weight tuning affects behavior significantly.', 'More computationally intensive.', 'Scores may be close — small changes flip decisions.'],
    pseudocode: `FOR each phase P in [NS_GREEN, EW_GREEN]:
  score[P] =
    vehicleDemand(P) × 0.30
  + waitingTime(P)   × 0.25
  + pedFairness()    × 0.15
  + emergency()      × 0.20
  + congestionReduce × 0.10
  - unfairnessPenalty

SELECT phase with max(score)
IF elapsed < MIN_GREEN: skip (safety)`,
  },
];

function AgentCard({ agent }) {
  return (
    <div style={{
      background: '#1e1e30',
      border: `1px solid ${agent.color}44`,
      borderRadius: 10,
      padding: '20px',
      marginBottom: 20,
    }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
        <div style={{
          width: 48, height: 48, borderRadius: 10,
          background: agent.color + '22',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 24,
        }}>
          {agent.icon}
        </div>
        <div>
          <div style={{ color: agent.color, fontWeight: 700, fontSize: 17 }}>{agent.name}</div>
          <div style={{
            background: agent.color + '22', color: agent.color,
            borderRadius: 4, padding: '2px 8px', fontSize: 11,
            display: 'inline-block', fontWeight: 600,
          }}>
            {agent.type}
          </div>
        </div>
      </div>

      <p style={{ color: '#c0c0d0', fontSize: 13, lineHeight: 1.6, margin: '0 0 16px' }}>
        {agent.summary}
      </p>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>
        {/* How it works */}
        <div>
          <div style={{ color: '#6b6b85', fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>
            How It Works
          </div>
          <ul style={{ margin: 0, paddingLeft: 16 }}>
            {agent.howItWorks.map((step, i) => (
              <li key={i} style={{ color: '#9a9ab0', fontSize: 12, lineHeight: 1.6, marginBottom: 4 }}>
                {step}
              </li>
            ))}
          </ul>
        </div>

        {/* Pros / Cons */}
        <div>
          <div style={{ color: '#6b6b85', fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>
            Strengths & Limitations
          </div>
          {agent.pros.map((p, i) => (
            <div key={`p${i}`} style={{ color: '#22c55e', fontSize: 12, marginBottom: 3 }}>✓ {p}</div>
          ))}
          {agent.cons.map((c, i) => (
            <div key={`c${i}`} style={{ color: '#ef4444', fontSize: 12, marginBottom: 3 }}>✗ {c}</div>
          ))}
        </div>
      </div>

      {/* Pseudocode */}
      <div>
        <div style={{ color: '#6b6b85', fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 6 }}>
          Decision Logic
        </div>
        <pre style={{
          background: '#0f0f1a',
          border: '1px solid #2a2a3d',
          borderRadius: 6,
          padding: '12px 14px',
          margin: 0,
          fontSize: 11,
          color: '#a0d4b8',
          lineHeight: 1.6,
          overflow: 'auto',
          fontFamily: "'Fira Code', 'Courier New', monospace",
        }}>
          {agent.pseudocode}
        </pre>
      </div>
    </div>
  );
}

export default function AgentDetails() {
  return (
    <div style={{ padding: 16, maxWidth: 1200, margin: '0 auto' }}>
      <div style={{ marginBottom: 20 }}>
        <h1 style={{ color: '#e2e2e8', fontSize: 20, fontWeight: 700, margin: 0 }}>
          Agent Details & Algorithms
        </h1>
        <p style={{ color: '#6b6b85', fontSize: 13, margin: '4px 0 0' }}>
          Inspect the decision-making logic of each traffic control approach.
        </p>
      </div>

      {/* Comparison overview */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10, marginBottom: 24 }}>
        {agents.map(a => (
          <div key={a.key} style={{
            background: '#1e1e30', border: `1px solid ${a.color}44`,
            borderRadius: 8, padding: '12px',
            borderTop: `3px solid ${a.color}`,
          }}>
            <div style={{ fontSize: 20, marginBottom: 6 }}>{a.icon}</div>
            <div style={{ color: a.color, fontWeight: 700, fontSize: 13 }}>{a.name}</div>
            <div style={{ color: '#6b6b85', fontSize: 11, marginTop: 4 }}>{a.type}</div>
          </div>
        ))}
      </div>

      {/* Full cards */}
      {agents.map(a => <AgentCard key={a.key} agent={a} />)}

      {/* Safety rules section */}
      <div className="panel">
        <div className="panel-header">Safety Controller (Overrides All Agents)</div>
        <p style={{ color: '#9a9ab0', fontSize: 13, lineHeight: 1.6, margin: '0 0 12px' }}>
          No matter which agent is selected, all decisions pass through a safety validator before being applied.
          Agents can propose phases, but the safety controller enforces these hard constraints:
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          {[
            ['No conflicting greens', 'NS and EW cannot both be green simultaneously.'],
            ['Yellow transition required', 'Green → Green must go through Yellow → All-Red → Green.'],
            ['All-Red clearance', '2-second all-red buffer after every yellow phase.'],
            ['Minimum green time', 'No green phase shorter than 8 seconds (safety).'],
            ['Maximum green time', 'No green phase longer than 45 seconds (fairness).'],
            ['Emergency preemption', 'Emergency vehicles get immediate safe green, with yellow transition.'],
            ['Pedestrian protection', 'All signals go red during pedestrian crossing phase.'],
            ['No instant switching', 'Signal changes are always sequenced correctly.'],
          ].map(([title, desc]) => (
            <div key={title} style={{ background: '#1e1e30', borderRadius: 6, padding: '10px 12px', borderLeft: '3px solid #22c55e' }}>
              <div style={{ color: '#22c55e', fontWeight: 600, fontSize: 12, marginBottom: 3 }}>{title}</div>
              <div style={{ color: '#9a9ab0', fontSize: 11 }}>{desc}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
