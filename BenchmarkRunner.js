// ============================================================
// BenchmarkRunner.js — Runs all 4 agents under identical conditions
// Uses seeded RNG for fair comparison. Runs in-memory without rendering.
// ============================================================

import { SimulationEngine } from './SimulationEngine.js';

const BENCHMARK_DURATION_MS = 90000; // 90 seconds simulated time
const BENCHMARK_TICK_MS = 100;       // 100ms ticks
const BENCHMARK_SEED = 42;           // Fixed seed for reproducibility

export class BenchmarkRunner {
  constructor() {
    this._running = false;
    this._results = null;
  }

  /**
   * Run benchmark for all 4 agents.
   * @param {string} density — 'low' | 'medium' | 'high'
   * @param {Function} onProgress — callback(agentKey, 0-1)
   * @returns {object} results map keyed by agent key
   */
  async run(density = 'medium', onProgress = () => {}) {
    this._running = true;
    const agents = ['FIXED', 'REFLEX', 'MODEL', 'UTILITY'];
    const results = {};

    for (const agentKey of agents) {
      if (!this._running) break;

      const engine = new SimulationEngine(BENCHMARK_SEED);
      engine.setAgent(agentKey);
      engine.setDensity(density);
      engine.start();

      const totalTicks = BENCHMARK_DURATION_MS / BENCHMARK_TICK_MS;
      let ticksDone = 0;

      // Run all ticks synchronously (no rendering needed)
      while (ticksDone < totalTicks && this._running) {
        engine.tick(BENCHMARK_TICK_MS);
        ticksDone++;

        // Yield to browser event loop every 200 ticks to prevent UI freeze
        if (ticksDone % 200 === 0) {
          await new Promise(r => setTimeout(r, 0));
          onProgress(agentKey, ticksDone / totalTicks);
        }
      }

      onProgress(agentKey, 1);
      results[agentKey] = {
        ...engine.metrics.toSummary(),
        agentName: engine._activeAgent.name,
      };
    }

    this._running = false;
    this._results = results;
    return results;
  }

  stop() {
    this._running = false;
  }

  getResults() {
    return this._results;
  }

  /**
   * Compute a comparison summary highlighting best/worst for each metric.
   */
  static summarize(results) {
    if (!results) return null;
    const keys = Object.keys(results);
    const metrics = [
      { key: 'avgWaitingTimeSec',      label: 'Avg Wait Time (s)',   lowerBetter: true  },
      { key: 'avgQueueLength',         label: 'Avg Queue Length',    lowerBetter: true  },
      { key: 'throughputPerMinute',    label: 'Throughput (veh/min)',lowerBetter: false },
      { key: 'vehiclesProcessed',      label: 'Vehicles Processed',  lowerBetter: false },
      { key: 'pedestrianAvgWaitSec',   label: 'Ped Wait Time (s)',   lowerBetter: true  },
      { key: 'avgEmergencyResponseSec',label: 'Emergency Response(s)',lowerBetter: true },
      { key: 'intersectionEfficiency', label: 'Efficiency Score',    lowerBetter: false },
    ];

    const summary = {};
    for (const m of metrics) {
      const values = keys.map(k => ({ key: k, value: results[k][m.key] }));
      const sorted = [...values].sort((a, b) =>
        m.lowerBetter ? a.value - b.value : b.value - a.value
      );
      summary[m.key] = {
        label: m.label,
        lowerBetter: m.lowerBetter,
        best: sorted[0].key,
        worst: sorted[sorted.length - 1].key,
        values: Object.fromEntries(values.map(v => [v.key, v.value])),
      };
    }

    return summary;
  }
}
