# Adaptive Traffic Control System
### CSE276 — Intelligent Intersection Simulation Using Agent-Based Decision Making

---

## Project Description

A complete, working simulation of a four-way urban intersection that demonstrates and compares four intelligent traffic signal control agents. All simulation logic runs in the browser using JavaScript — no backend, no APIs, no database required.

## Features

- **Live 4-way intersection simulation** with animated vehicles, pedestrians, and traffic signals
- **Four agent implementations**: Fixed-Time, Simple Reflex, Model-Based, Utility-Based
- **Emergency vehicle preemption** with safe signal sequencing (yellow → all-red → emergency green)
- **Pedestrian crossing management** with fairness enforcement
- **Real-time metrics**: wait time, throughput, queue length, efficiency score
- **Live decision log** showing every agent decision with reasoning
- **Agent comparison benchmark** using identical traffic conditions (seeded RNG)
- **Four pages**: Dashboard, Agent Comparison, Agent Details, About Project

## Technologies Used

| Technology | Purpose |
|---|---|
| React + Vite | UI framework |
| JavaScript (ES6+) | Simulation engine, agents |
| HTML5 Canvas | 60fps intersection rendering |
| Chart.js + react-chartjs-2 | Benchmark bar charts |
| react-router-dom | Multi-page navigation |

## Run Instructions

```bash
cd adaptive-traffic-control
npm install
npm run dev
```

Open **http://localhost:5173**

## Agent Explanations

1. **Fixed-Time** — Baseline fixed 20s cycle, no adaptation
2. **Simple Reflex** — IF-THEN rules on current queue lengths
3. **Model-Based** — Queue history + trend tracking + predictive allocation
4. **Utility-Based** — Multi-criteria scoring: vehicle demand + wait + pedestrian fairness + emergency

## Metrics

| Metric | Method |
|---|---|
| Avg Wait Time | Sum of vehicle wait times / count |
| Throughput | Vehicles passing per minute (60s window) |
| Queue Length | Rolling average across all directions |
| Efficiency | Composite score 0-100 |

*CSE276 Course Project — No backend required*
