// ============================================================
// App.jsx — Root app with routing and shared simulation state
// ============================================================

import { BrowserRouter, Routes, Route, NavLink } from 'react-router-dom';
import { useSimulation } from './hooks/useSimulation.js';
import Dashboard from './pages/Dashboard.jsx';
import AgentComparison from './pages/AgentComparison.jsx';
import AgentDetails from './pages/AgentDetails.jsx';
import AboutProject from './pages/AboutProject.jsx';

const NAV_LINKS = [
  { path: '/',           label: 'Dashboard',       icon: '🟢' },
  { path: '/comparison', label: 'Agent Comparison', icon: '📊' },
  { path: '/agents',     label: 'Agent Details',    icon: '🧠' },
  { path: '/about',      label: 'About Project',    icon: '📋' },
];

function Navbar({ snapshot }) {
  const isRunning = snapshot?.isRunning;
  return (
    <nav style={{
      position: 'sticky', top: 0, zIndex: 100,
      background: '#13131f',
      borderBottom: '1px solid #2a2a3d',
      display: 'flex', alignItems: 'center',
      padding: '0 20px', height: 56,
      gap: 8,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginRight: 24 }}>
        <div style={{
          width: 32, height: 32, borderRadius: 8,
          background: 'linear-gradient(135deg, #22c55e, #3b82f6)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 16,
        }}>🚦</div>
        <div>
          <div style={{ color: '#e2e2e8', fontWeight: 700, fontSize: 14, lineHeight: 1.1 }}>
            Adaptive Traffic Control
          </div>
          <div style={{ color: '#6b6b85', fontSize: 10 }}>
            CSE276 · Intelligent Intersection Simulation
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 4, flex: 1 }}>
        {NAV_LINKS.map(link => (
          <NavLink
            key={link.path}
            to={link.path}
            end={link.path === '/'}
            style={({ isActive }) => ({
              padding: '6px 14px',
              borderRadius: 6,
              fontSize: 13,
              fontWeight: isActive ? 600 : 400,
              color: isActive ? '#e2e2e8' : '#9a9ab0',
              background: isActive ? '#2d2d44' : 'transparent',
              textDecoration: 'none',
              display: 'flex', alignItems: 'center', gap: 6,
              transition: 'all 0.15s',
            })}
          >
            <span>{link.icon}</span>
            <span>{link.label}</span>
          </NavLink>
        ))}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div style={{
          width: 8, height: 8, borderRadius: '50%',
          background: isRunning ? '#22c55e' : '#6b6b85',
          boxShadow: isRunning ? '0 0 6px #22c55e' : 'none',
        }} />
        <span style={{ color: '#6b6b85', fontSize: 12 }}>
          {isRunning ? 'Running' : 'Paused'}
        </span>
        {snapshot?.simTimeFmt && (
          <span style={{
            background: '#1e1e30', border: '1px solid #3a3a55',
            borderRadius: 4, padding: '2px 8px',
            color: '#9a9ab0', fontSize: 11, fontFamily: 'monospace',
          }}>
            {snapshot.simTimeFmt}
          </span>
        )}
      </div>
    </nav>
  );
}

function AppContent() {
  const sim = useSimulation();

  return (
    <div style={{ minHeight: '100vh', background: '#0f0f1a', color: '#e2e2e8' }}>
      <Navbar snapshot={sim.snapshot} />
      <main style={{ minHeight: 'calc(100vh - 56px)' }}>
        <Routes>
          <Route
            path="/"
            element={
              <Dashboard
                engineRef={sim.engineRef}
                snapshot={sim.snapshot}
                onStart={sim.start}
                onPause={sim.pause}
                onReset={sim.reset}
                onSpawnVehicle={sim.spawnVehicle}
                onSpawnEmergency={sim.spawnEmergency}
                onRequestPedestrian={sim.requestPedestrian}
                onSetAgent={sim.setAgent}
                onSetDensity={sim.setDensity}
                onSetSpeed={sim.setSpeed}
              />
            }
          />
          <Route path="/comparison" element={<AgentComparison />} />
          <Route path="/agents" element={<AgentDetails />} />
          <Route path="/about" element={<AboutProject />} />
        </Routes>
      </main>
      <footer style={{
        borderTop: '1px solid #2a2a3d',
        padding: '12px 20px',
        display: 'flex', justifyContent: 'space-between',
        fontSize: 11, color: '#5a5a72',
      }}>
        <span>CSE276 · Adaptive Traffic Signal Control · 2024</span>
        <span>Built with React + Vite · No external APIs required</span>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  );
}
