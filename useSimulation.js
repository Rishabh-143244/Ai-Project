// ============================================================
// useSimulation.js — React hook for simulation integration
// Creates engine, drives animation loop, syncs state to React.
// ============================================================

import { useRef, useState, useEffect, useCallback } from 'react';
import { SimulationEngine } from '../simulation/SimulationEngine.js';

const UI_UPDATE_INTERVAL_MS = 120; // how often React state refreshes

export function useSimulation() {
  const engineRef = useRef(null);
  const rafRef = useRef(null);
  const lastTimeRef = useRef(null);
  const uiAccRef = useRef(0);
  const [snapshot, setSnapshot] = useState(null);

  // Create engine once
  if (!engineRef.current) {
    engineRef.current = new SimulationEngine();
  }

  useEffect(() => {
    const engine = engineRef.current;

    function loop(now) {
      if (lastTimeRef.current === null) lastTimeRef.current = now;
      const realDt = Math.min(now - lastTimeRef.current, 100); // cap at 100ms to prevent spiral
      lastTimeRef.current = now;

      const speedMult = engine.speedMultiplier;
      const simDt = realDt * speedMult;

      engine.tick(simDt);

      uiAccRef.current += realDt;
      if (uiAccRef.current >= UI_UPDATE_INTERVAL_MS) {
        uiAccRef.current = 0;
        setSnapshot(engine.getSnapshot());
      }

      rafRef.current = requestAnimationFrame(loop);
    }

    rafRef.current = requestAnimationFrame(loop);

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  // ── Control callbacks ────────────────────────────────────

  const start = useCallback(() => {
    engineRef.current?.start();
    setSnapshot(engineRef.current?.getSnapshot());
  }, []);

  const pause = useCallback(() => {
    engineRef.current?.pause();
    setSnapshot(engineRef.current?.getSnapshot());
  }, []);

  const reset = useCallback(() => {
    engineRef.current?.reset();
    setSnapshot(engineRef.current?.getSnapshot());
  }, []);

  const spawnVehicle = useCallback((direction, type) => {
    engineRef.current?.spawnVehicle(direction, type);
  }, []);

  const spawnEmergency = useCallback(() => {
    engineRef.current?.spawnEmergencyVehicle();
  }, []);

  const requestPedestrian = useCallback((side) => {
    engineRef.current?.requestPedestrianCrossing(side);
  }, []);

  const setAgent = useCallback((key) => {
    engineRef.current?.setAgent(key);
    setSnapshot(engineRef.current?.getSnapshot());
  }, []);

  const setDensity = useCallback((key) => {
    engineRef.current?.setDensity(key);
  }, []);

  const setSpeed = useCallback((mult) => {
    engineRef.current?.setSpeed(mult);
  }, []);

  return {
    engineRef,
    snapshot,
    start,
    pause,
    reset,
    spawnVehicle,
    spawnEmergency,
    requestPedestrian,
    setAgent,
    setDensity,
    setSpeed,
  };
}
