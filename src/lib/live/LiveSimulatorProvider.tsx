"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useCRM } from "@/lib/store";
import { chooseSimulationAction, randomDelay, simulatorPreferenceKey } from "./simulator";

interface LiveSimulatorContextValue { enabled: boolean; setEnabled: (enabled: boolean) => void; }
const LiveSimulatorContext = createContext<LiveSimulatorContextValue | null>(null);

export function LiveSimulatorProvider({ children }: { children: ReactNode }) {
  const { data, hydrated, currentUserId, actions } = useCRM();
  const [enabled, setEnabledState] = useState(true);
  const [preferenceLoaded, setPreferenceLoaded] = useState(false);
  const dataRef = useRef(data);
  const userRef = useRef(currentUserId);
  const timerRef = useRef<number | null>(null);
  dataRef.current = data;
  userRef.current = currentUserId;

  useEffect(() => {
    if (window.localStorage.getItem(simulatorPreferenceKey()) === "off") setEnabledState(false);
    setPreferenceLoaded(true);
  }, []);

  useEffect(() => {
    const onReset = () => {
      setEnabledState(true);
      window.localStorage.setItem(simulatorPreferenceKey(), "on");
    };
    window.addEventListener("northlight-crm:reset", onReset);
    return () => window.removeEventListener("northlight-crm:reset", onReset);
  }, []);

  const setEnabled = (next: boolean) => {
    setEnabledState(next);
    window.localStorage.setItem(simulatorPreferenceKey(), next ? "on" : "off");
  };

  useEffect(() => {
    if (!hydrated || !preferenceLoaded || !enabled) return;
    const clearTimer = () => { if (timerRef.current !== null) window.clearTimeout(timerRef.current); timerRef.current = null; };
    const schedule = () => {
      clearTimer();
      if (document.hidden) return;
      timerRef.current = window.setTimeout(() => {
        if (!document.hidden) chooseSimulationAction(dataRef.current, userRef.current)?.run(actions);
        schedule();
      }, randomDelay());
    };
    const onVisibilityChange = () => (document.hidden ? clearTimer() : schedule());
    document.addEventListener("visibilitychange", onVisibilityChange);
    schedule();
    return () => { document.removeEventListener("visibilitychange", onVisibilityChange); clearTimer(); };
  }, [actions, enabled, hydrated, preferenceLoaded]);

  const value = useMemo(() => ({ enabled, setEnabled }), [enabled]);
  return <LiveSimulatorContext.Provider value={value}>{children}</LiveSimulatorContext.Provider>;
}

export function useLiveSimulator(): LiveSimulatorContextValue {
  const context = useContext(LiveSimulatorContext);
  if (!context) throw new Error("useLiveSimulator must be used inside <LiveSimulatorProvider>");
  return context;
}
