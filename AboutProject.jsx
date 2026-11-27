// ============================================================
// AboutProject.jsx — Project information, methodology, architecture
// ============================================================

export default function AboutProject() {
  return (
    <div style={{ padding: 16, maxWidth: 1000, margin: '0 auto' }}>
      <div style={{ marginBottom: 20 }}>
        <h1 style={{ color: '#e2e2e8', fontSize: 22, fontWeight: 700, margin: 0 }}>
          About This Project
        </h1>
        <p style={{ color: '#6b6b85', fontSize: 13, margin: '4px 0 0' }}>
          CSE276 · Adaptive Traffic Signal Control Agent for Urban Intersections
        </p>
      </div>

      <Section title="Problem Statement">
        <p>
          Fixed-time traffic signals used at most real-world urban intersections operate on a predetermined cycle regardless of actual vehicle demand.
          During off-peak hours, vehicles wait at red lights while the cross-street is empty.
          During unexpected traffic surges, a single direction becomes congested while the signal wastes time serving an empty road.
          This results in unnecessary delays, fuel waste, and pedestrian inconvenience.
        </p>
        <p>
          This project explores how intelligent agent-based approaches can adaptively control traffic signals based on real-time conditions,
          and compares four progressively sophisticated agents on measured performance metrics.
        </p>
      </Section>

      <Section title="Objectives">
        <ul>
          <li>Simulate a realistic four-way urban intersection with vehicles, pedestrians, and emergency vehicles.</li>
          <li>Implement four traffic control approaches: Fixed-Time, Simple Reflex, Model-Based, and Utility-Based.</li>
          <li>Demonstrate adaptive signal control that reduces average waiting time and improves throughput.</li>
          <li>Implement emergency vehicle preemption with safe signal sequencing.</li>
          <li>Collect and compare real performance metrics across all four approaches.</li>
        </ul>
      </Section>

      <Section title="Existing System: Fixed-Time Control">
        <p>
          Traditional traffic signals operate on a fixed cycle: for example, NS Green for 20 seconds, Yellow for 3 seconds, EW Green for 20 seconds, Yellow for 3 seconds.
          The cycle repeats regardless of how many vehicles are waiting in each direction.
        </p>
        <ul>
          <li><strong style={{ color: '#ef4444' }}>Limitation 1:</strong> Wastes green time when one direction is empty.</li>
          <li><strong style={{ color: '#ef4444' }}>Limitation 2:</strong> Cannot extend green when a direction has unusually high traffic.</li>
          <li><strong style={{ color: '#ef4444' }}>Limitation 3:</strong> Does not respond to emergency vehicles without additional hardware.</li>
          <li><strong style={{ color: '#ef4444' }}>Limitation 4:</strong> Treats all traffic conditions identically, regardless of time or day.</li>
        </ul>
      </Section>

      <Section title="Proposed System">
        <p>
          This project implements a web-based simulation using JavaScript where the signal controller can be switched between four agent types:
        </p>
        <ol>
          <li><strong>Fixed-Time Agent</strong> — Baseline with fixed 20-second cycles.</li>
          <li><strong>Simple Reflex Agent</strong> — Applies IF-THEN rules based on current observed queues (extend green if queue is high, switch early if other side is congested).</li>
          <li><strong>Model-Based Agent</strong> — Tracks queue history, estimates arrival rates, identifies traffic trends (increasing/stable/decreasing), and allocates green time based on predicted demand.</li>
          <li><strong>Utility-Based Agent</strong> — Computes a scored utility for each possible phase using vehicle demand, wait time, pedestrian fairness, emergency priority, and congestion reduction. Selects the highest-utility valid phase.</li>
        </ol>
      </Section>

      <Section title="Emergency Vehicle Preemption">
        <p>When an emergency vehicle (ambulance) is spawned:</p>
        <ol>
          <li>Its approach direction is detected immediately.</li>
          <li>An emergency alert is displayed to the user.</li>
          <li>The current green phase transitions to yellow (3 seconds), then all-red (2 seconds), then emergency green for the ambulance's direction.</li>
          <li>Conflicting traffic stops safely before the emergency green is activated.</li>
          <li>Once the ambulance has passed through the intersection, normal control resumes.</li>
        </ol>
        <p>This safety sequence ensures no conflicting movements happen during the emergency response.</p>
      </Section>

      <Section title="Pedestrian Safety">
        <p>Pedestrians can request crossing at any of the four crosswalks. The system:</p>
        <ul>
          <li>Accepts crossing requests and queues them for the next safe opportunity.</li>
          <li>Sets all vehicle signals to red during the pedestrian phase (10 seconds).</li>
          <li>Automatically grants crossings if a pedestrian has waited over 60 seconds (fairness guarantee).</li>
          <li>Tracks pedestrian wait times and counts how many have crossed safely.</li>
        </ul>
      </Section>

      <Section title="Performance Metrics">
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 10 }}>
          {[
            ['Average Waiting Time', 'Sum of all vehicle wait times divided by number of vehicles that waited. Measured in seconds. Lower is better.'],
            ['Throughput', 'Number of vehicles that successfully pass through the intersection per minute. Higher is better.'],
            ['Average Queue Length', 'Rolling average of vehicles waiting across all simulation time. Lower is better.'],
            ['Pedestrian Fairness', 'Average pedestrian wait time and count of successful crossings. Lower wait = higher fairness.'],
            ['Emergency Response Time', 'Time from ambulance detection to clearance of the intersection. Measured in seconds.'],
            ['Intersection Efficiency', 'Composite score 0–100: 40% throughput + 30% wait time + 20% queue + 10% pedestrian. Higher is better.'],
          ].map(([name, desc]) => (
            <div key={name} style={{
              background: '#1e1e30', borderRadius: 8, padding: '12px',
              borderLeft: '3px solid #3b82f6',
            }}>
              <div style={{ color: '#60a5fa', fontWeight: 600, fontSize: 13, marginBottom: 4 }}>{name}</div>
              <div style={{ color: '#9a9ab0', fontSize: 12, lineHeight: 1.5 }}>{desc}</div>
            </div>
          ))}
        </div>
      </Section>

      <Section title="System Architecture">
        <p>The project uses a modular structure with clearly separated responsibilities:</p>
        <div style={{ background: '#0f0f1a', borderRadius: 8, padding: '16px', border: '1px solid #2a2a3d', marginTop: 10 }}>
          <pre style={{ color: '#a0d4b8', fontSize: 11, lineHeight: 1.8, margin: 0, fontFamily: "'Fira Code', monospace" }}>
{`src/
├── simulation/
│   ├── constants.js         Intersection geometry, timing, density
│   ├── Vehicle.js           Vehicle class: movement, following, stopping
│   ├── Pedestrian.js        Pedestrian class: waiting and crossing
│   ├── SignalController.js  Signal state machine + safety rules
│   ├── MetricsCalculator.js Real metrics from simulation events
│   ├── SimulationEngine.js  Main engine: tick, spawning, coordination
│   └── BenchmarkRunner.js   Runs all 4 agents with same seed
├── agents/
│   ├── FixedTimeAgent.js    Fixed 20s cycle baseline
│   ├── SimpleReflexAgent.js IF-THEN rule-based agent
│   ├── ModelBasedAgent.js   Queue history + trend tracking
│   └── UtilityBasedAgent.js Multi-criteria utility scoring
├── hooks/
│   └── useSimulation.js     React hook: animation loop + state sync
├── components/
│   ├── IntersectionCanvas   Canvas 60fps renderer
│   ├── SignalStatusPanel    Four signal displays
│   ├── MetricsPanel         Live metric cards
│   ├── ControlPanel         All simulation controls
│   ├── DecisionLog          Scrollable agent decision log
│   └── EmergencyPanel       Emergency alert display
└── pages/
    ├── Dashboard            Live simulation view
    ├── AgentComparison      Benchmark + charts + table
    ├── AgentDetails         Algorithm explanations
    └── AboutProject         This page`}
          </pre>
        </div>
      </Section>

      <Section title="Technology Stack">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
          {[
            ['React + Vite', 'UI framework and fast dev server'],
            ['JavaScript (ES6+)', 'All simulation logic, agents, and engine'],
            ['HTML5 Canvas', '60fps intersection rendering'],
            ['Chart.js', 'Bar charts for benchmark comparison'],
            ['react-router-dom', 'Multi-page navigation'],
            ['Lucide Icons', 'UI icons'],
          ].map(([tech, desc]) => (
            <div key={tech} style={{ background: '#1e1e30', borderRadius: 8, padding: '10px 12px', border: '1px solid #3a3a55' }}>
              <div style={{ color: '#e2e2e8', fontWeight: 600, fontSize: 12 }}>{tech}</div>
              <div style={{ color: '#6b6b85', fontSize: 11, marginTop: 2 }}>{desc}</div>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Future Improvements">
        <ul>
          <li>Multi-lane support with turning movements (left turn, right turn, U-turn).</li>
          <li>Machine learning agent using Q-learning or Deep RL to learn optimal timing policies.</li>
          <li>Real-world data integration via traffic API or camera feed simulation.</li>
          <li>Vehicle priority levels (buses, trucks vs. cars).</li>
          <li>Coordinated signal control across multiple connected intersections (green wave).</li>
          <li>Pedestrian detection (camera-based) instead of button request.</li>
          <li>Mobile app integration for real-time intersection monitoring.</li>
        </ul>
      </Section>

      <div style={{
        background: '#1e1e30', border: '1px solid #3a3a55',
        borderRadius: 8, padding: '14px 16px', marginTop: 20,
        display: 'flex', gap: 16, flexWrap: 'wrap',
      }}>
        <div>
          <div style={{ color: '#6b6b85', fontSize: 11 }}>Project</div>
          <div style={{ color: '#e2e2e8', fontSize: 13, fontWeight: 600 }}>CSE276 Course Project</div>
        </div>
        <div>
          <div style={{ color: '#6b6b85', fontSize: 11 }}>System</div>
          <div style={{ color: '#e2e2e8', fontSize: 13, fontWeight: 600 }}>Adaptive Traffic Control System</div>
        </div>
        <div>
          <div style={{ color: '#6b6b85', fontSize: 11 }}>Stack</div>
          <div style={{ color: '#e2e2e8', fontSize: 13, fontWeight: 600 }}>React + Vite · Pure JS Simulation</div>
        </div>
        <div>
          <div style={{ color: '#6b6b85', fontSize: 11 }}>Backend Required</div>
          <div style={{ color: '#22c55e', fontSize: 13, fontWeight: 600 }}>None — runs entirely in browser</div>
        </div>
      </div>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <div style={{ marginBottom: 24 }}>
      <h2 style={{
        color: '#c0c0d0', fontSize: 15, fontWeight: 700,
        borderBottom: '1px solid #3a3a55',
        paddingBottom: 8, marginBottom: 12,
      }}>
        {title}
      </h2>
      <div style={{ color: '#9a9ab0', fontSize: 13, lineHeight: 1.7 }}>
        {children}
      </div>
    </div>
  );
}
