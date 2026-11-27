// ============================================================
// AgentComparison.jsx — Benchmark all 4 agents and compare results
// ============================================================

import { useState, useRef } from 'react';
import { Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS, CategoryScale, LinearScale,
  BarElement, Title, Tooltip, Legend,
} from 'chart.js';
import { BenchmarkRunner } from '../simulation/BenchmarkRunner.js';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

const AGENT_COLORS = {
  FIXED:   '#94a3b8',
  REFLEX:  '#60a5fa',
  MODEL:   '#a78bfa',
  UTILITY: '#34d399',
};

const AGENT_NAMES = {
  FIXED:   'Fixed-Time',
  REFLEX:  'Simple Reflex',
  MODEL:   'Model-Based',
  UTILITY: 'Utility-Based',
};

const METRICS_CONFIG = [
  { key: 'avgWaitingTimeSec',      label: 'Avg Wait Time (s)',   lowerBetter: true  },
  { key: 'avgQueueLength',         label: 'Avg Queue Length',    lowerBetter: true  },
  { key: 'throughputPerMinute',    label: 'Throughput (veh/min)',lowerBetter: false },
  { key: 'vehiclesProcessed',      label: 'Vehicles Processed',  lowerBetter: false },
  { key: 'intersectionEfficiency', label: 'Efficiency Score',    lowerBetter: false },
];

function ProgressBar({ agent, progress }) {
  return (
    <div style={{ marginBottom: 8 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
        <span style={{ color: '#e2e2e8' }}>{AGENT_NAMES[agent]}</span>
        <span style={{ color: '#6b6b85' }}>{(progress * 100).toFixed(0)}%</span>
      </div>
      <div style={{ background: '#2d2d44', borderRadius: 4, height: 6 }}>
        <div style={{
          width: `${progress * 100}%`,
          height: '100%',
          background: AGENT_COLORS[agent],
          borderRadius: 4,
          transition: 'width 0.3s',
        }} />
      </div>
    </div>
  );
}

function ComparisonChart({ results, metric }) {
  if (!results) return null;
  const agents = Object.keys(results);
  const cfg = METRICS_CONFIG.find(m => m.key === metric) || METRICS_CONFIG[0];

  const data = {
    labels: agents.map(k => AGENT_NAMES[k]),
    datasets: [{
      label: cfg.label,
      data: agents.map(k => parseFloat((results[k][metric] || 0).toFixed(2))),
      backgroundColor: agents.map(k => AGENT_COLORS[k] + 'cc'),
      borderColor: agents.map(k => AGENT_COLORS[k]),
      borderWidth: 1,
      borderRadius: 4,
    }],
  };

  const options = {
    responsive: true,
    plugins: {
      legend: { display: false },
      title: {
        display: true,
        text: cfg.label,
        color: '#e2e2e8',
        font: { size: 13 },
      },
      tooltip: {
        callbacks: {
          label: ctx => `${ctx.parsed.y.toFixed(2)}`,
        },
      },
    },
    scales: {
      x: { ticks: { color: '#9a9ab0' }, grid: { color: '#2a2a3d' } },
      y: { ticks: { color: '#9a9ab0' }, grid: { color: '#2a2a3d' } },
    },
  };

  return <Bar data={data} options={options} />;
}

function ResultsTable({ results, summary }) {
  if (!results || !summary) return null;
  const agents = Object.keys(results);

  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
        <thead>
          <tr>
            <th style={{ textAlign: 'left', color: '#6b6b85', padding: '6px 10px', borderBottom: '1px solid #3a3a55' }}>
              Metric
            </th>
            {agents.map(k => (
              <th key={k} style={{
                textAlign: 'center', color: AGENT_COLORS[k],
                padding: '6px 10px', borderBottom: '1px solid #3a3a55',
              }}>
                {AGENT_NAMES[k]}
              </th>
            ))}
            <th style={{ textAlign: 'center', color: '#6b6b85', padding: '6px 10px', borderBottom: '1px solid #3a3a55' }}>
              Best
            </th>
          </tr>
        </thead>
        <tbody>
          {METRICS_CONFIG.map(m => {
            const s = summary[m.key];
            return (
              <tr key={m.key} style={{ borderBottom: '1px solid #2a2a3d' }}>
                <td style={{ color: '#9a9ab0', padding: '7px 10px' }}>{m.label}</td>
                {agents.map(k => {
                  const val = results[k][m.key];
                  const isBest = s?.best === k;
                  return (
                    <td key={k} style={{
                      textAlign: 'center', padding: '7px 10px',
                      color: isBest ? AGENT_COLORS[k] : '#c0c0d0',
                      fontWeight: isBest ? 700 : 400,
                    }}>
                      {typeof val === 'number' ? val.toFixed(2) : val ?? '—'}
                      {isBest && ' ⭐'}
                    </td>
                  );
                })}
                <td style={{ textAlign: 'center', padding: '7px 10px' }}>
                  <span style={{
                    background: AGENT_COLORS[s?.best] + '33',
                    color: AGENT_COLORS[s?.best],
                    borderRadius: 4, padding: '2px 8px', fontSize: 11, fontWeight: 600,
                  }}>
                    {AGENT_NAMES[s?.best] || '—'}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default function AgentComparison() {
  const [results, setResults] = useState(null);
  const [summary, setSummary] = useState(null);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState({});
  const [density, setDensity] = useState('medium');
  const [activeMetric, setActiveMetric] = useState('avgWaitingTimeSec');
  const runnerRef = useRef(null);

  async function handleRunBenchmark() {
    setRunning(true);
    setResults(null);
    setSummary(null);
    setProgress({ FIXED: 0, REFLEX: 0, MODEL: 0, UTILITY: 0 });

    const runner = new BenchmarkRunner();
    runnerRef.current = runner;

    try {
      const res = await runner.run(density, (agentKey, pct) => {
        setProgress(prev => ({ ...prev, [agentKey]: pct }));
      });

      const sum = BenchmarkRunner.summarize(res);
      setResults(res);
      setSummary(sum);
    } catch (err) {
      console.error('Benchmark error:', err);
    }

    setRunning(false);
  }

  function handleStop() {
    runnerRef.current?.stop();
    setRunning(false);
  }

  const winner = summary ? (
    Object.values(summary).reduce((acc, s) => {
      acc[s.best] = (acc[s.best] || 0) + 1;
      return acc;
    }, {})
  ) : null;

  const bestOverall = winner
    ? Object.entries(winner).sort((a, b) => b[1] - a[1])[0]?.[0]
    : null;

  return (
    <div style={{ padding: 16, maxWidth: 1400, margin: '0 auto' }}>
      <div style={{ marginBottom: 16 }}>
        <h1 style={{ color: '#e2e2e8', fontSize: 20, fontWeight: 700, margin: 0 }}>
          Agent Comparison Benchmark
        </h1>
        <p style={{ color: '#6b6b85', fontSize: 13, margin: '4px 0 0' }}>
          Run all 4 agents under identical traffic conditions using a fixed random seed for a fair comparison.
        </p>
      </div>

      {/* Controls */}
      <div className="panel" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <div>
            <div style={{ color: '#6b6b85', fontSize: 11, marginBottom: 4 }}>Traffic Density</div>
            <div style={{ display: 'flex', gap: 6 }}>
              {['low', 'medium', 'high'].map(d => (
                <button
                  key={d}
                  onClick={() => setDensity(d)}
                  disabled={running}
                  style={{
                    padding: '6px 14px', borderRadius: 6, fontSize: 12,
                    fontWeight: 600, cursor: running ? 'not-allowed' : 'pointer',
                    background: density === d ? '#3b82f633' : '#1e1e30',
                    border: `1px solid ${density === d ? '#3b82f6' : '#3a3a55'}`,
                    color: density === d ? '#3b82f6' : '#9a9ab0',
                    fontFamily: 'inherit',
                  }}
                >
                  {d.charAt(0).toUpperCase() + d.slice(1)}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, marginLeft: 'auto' }}>
            {!running ? (
              <button
                onClick={handleRunBenchmark}
                style={{
                  background: '#22c55e', color: '#fff', border: 'none',
                  borderRadius: 6, padding: '8px 20px', fontSize: 13,
                  fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit',
                }}
              >
                ▶ Run Benchmark
              </button>
            ) : (
              <button
                onClick={handleStop}
                style={{
                  background: '#ef4444', color: '#fff', border: 'none',
                  borderRadius: 6, padding: '8px 20px', fontSize: 13,
                  fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit',
                }}
              >
                ⏹ Stop
              </button>
            )}
          </div>
        </div>

        {/* Progress */}
        {running && (
          <div style={{ marginTop: 16 }}>
            <div style={{ color: '#9a9ab0', fontSize: 12, marginBottom: 8 }}>
              Running 90-second simulation for each agent (seed=42)...
            </div>
            {Object.entries(progress).map(([k, p]) => (
              <ProgressBar key={k} agent={k} progress={p} />
            ))}
          </div>
        )}
      </div>

      {/* Results */}
      {results && summary && (
        <>
          {/* Best overall */}
          {bestOverall && (
            <div style={{
              background: AGENT_COLORS[bestOverall] + '22',
              border: `1px solid ${AGENT_COLORS[bestOverall]}55`,
              borderRadius: 8, padding: '12px 16px', marginBottom: 16,
              display: 'flex', alignItems: 'center', gap: 12,
            }}>
              <span style={{ fontSize: 24 }}>🏆</span>
              <div>
                <div style={{ color: AGENT_COLORS[bestOverall], fontWeight: 700, fontSize: 15 }}>
                  Best Overall: {AGENT_NAMES[bestOverall]}
                </div>
                <div style={{ color: '#9a9ab0', fontSize: 12 }}>
                  Wins {winner[bestOverall]} out of {Object.keys(summary).length} metrics at {density} density.
                </div>
              </div>
            </div>
          )}

          {/* Chart section */}
          <div className="panel" style={{ marginBottom: 16 }}>
            <div className="panel-header">Performance Charts</div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
              {METRICS_CONFIG.map(m => (
                <button
                  key={m.key}
                  onClick={() => setActiveMetric(m.key)}
                  style={{
                    padding: '5px 12px', borderRadius: 6, fontSize: 11,
                    cursor: 'pointer', fontFamily: 'inherit',
                    background: activeMetric === m.key ? '#3b82f633' : '#1e1e30',
                    border: `1px solid ${activeMetric === m.key ? '#3b82f6' : '#3a3a55'}`,
                    color: activeMetric === m.key ? '#3b82f6' : '#9a9ab0',
                  }}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <div style={{ maxWidth: 500 }}>
              <ComparisonChart results={results} metric={activeMetric} />
            </div>
          </div>

          {/* Results table */}
          <div className="panel">
            <div className="panel-header">Comparison Table</div>
            <ResultsTable results={results} summary={summary} />
          </div>

          {/* Summary cards */}
          <div style={{ marginTop: 16, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 10 }}>
            {METRICS_CONFIG.map(m => {
              const s = summary[m.key];
              return (
                <div key={m.key} style={{
                  background: '#1e1e30', border: '1px solid #3a3a55',
                  borderRadius: 8, padding: '10px 12px',
                }}>
                  <div style={{ color: '#6b6b85', fontSize: 11, marginBottom: 4 }}>{m.label}</div>
                  <div style={{ fontSize: 11 }}>
                    <span style={{ color: '#22c55e', fontWeight: 600 }}>
                      🥇 Best: {AGENT_NAMES[s.best]}
                    </span>
                    <span style={{ color: '#6b6b85' }}> ({(s.values[s.best] || 0).toFixed(2)})</span>
                  </div>
                  <div style={{ color: '#5a5a72', fontSize: 10, marginTop: 2 }}>
                    {m.lowerBetter ? 'Lower is better' : 'Higher is better'}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {!running && !results && (
        <div className="panel" style={{ textAlign: 'center', padding: 32 }}>
          <div style={{ fontSize: 32, marginBottom: 12 }}>📊</div>
          <div style={{ color: '#9a9ab0', fontSize: 14 }}>
            Click <strong style={{ color: '#22c55e' }}>Run Benchmark</strong> to simulate all 4 agents
            under identical conditions and compare their performance.
          </div>
          <div style={{ color: '#5a5a72', fontSize: 12, marginTop: 8 }}>
            Each agent runs for 90 simulated seconds with seed=42 for reproducibility.
          </div>
        </div>
      )}
    </div>
  );
}
