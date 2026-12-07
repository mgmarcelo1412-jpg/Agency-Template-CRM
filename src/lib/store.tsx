"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type {
  Campaign,
  Client,
  Contact,
  CRMData,
  ID,
  Invoice,
  ISODate,
  Lead,
  Opportunity,
  Project,
  TeamMember,
} from "./types";
import { createActions, type CRMActions } from "./actions";
import { STORAGE_KEY } from "./constants";
import { todayISO } from "./dates";
import { buildSeed, emptyData } from "./seed";

interface Lookups {
  userById: Map<ID, TeamMember>;
  clientById: Map<ID, Client>;
  contactById: Map<ID, Contact>;
  campaignById: Map<ID, Campaign>;
  leadById: Map<ID, Lead>;
  opportunityById: Map<ID, Opportunity>;
  projectById: Map<ID, Project>;
  invoiceById: Map<ID, Invoice>;
}

export interface CRMContextValue extends Lookups {
  data: CRMData;
  /** False until the browser's saved data (or the demo data) has been loaded. */
  hydrated: boolean;
  today: ISODate;
  currentUserId: ID;
  currentUser: TeamMember | undefined;
  setCurrentUserId: (id: ID) => void;
  actions: CRMActions;
  resetDemo: () => void;
}

interface Persisted {
  version: 1;
  data: CRMData;
  currentUserId: ID;
}

const CRMContext = createContext<CRMContextValue | null>(null);

function indexBy<T extends { id: ID }>(items: T[]): Map<ID, T> {
  return new Map(items.map((item) => [item.id, item]));
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<CRMData>(emptyData);
  const [hydrated, setHydrated] = useState(false);
  const [today, setToday] = useState<ISODate>("2000-01-01");
  const [currentUserId, setCurrentUserId] = useState<ID>("u_maya");

  // Actions read the latest data and user through refs so the actions object never changes.
  const dataRef = useRef(data);
  dataRef.current = data;
  const userRef = useRef(currentUserId);
  userRef.current = currentUserId;
  const actions = useMemo(
    () => createActions(setData, () => dataRef.current, () => userRef.current),
    [],
  );

  // Load saved data on the client only, so server and browser markup always match.
  useEffect(() => {
    const t = todayISO();
    setToday(t);
    let saved: Persisted | null = null;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) saved = JSON.parse(raw) as Persisted;
    } catch {
      saved = null;
    }
    if (saved && saved.version === 1 && saved.data && Array.isArray(saved.data.clients)) {
      setData({ ...emptyData(), ...saved.data });
      if (saved.currentUserId) setCurrentUserId(saved.currentUserId);
    } else {
      setData(buildSeed(t));
    }
    setHydrated(true);
  }, []);

  // Keep "today" fresh if the tab stays open past midnight.
  useEffect(() => {
    const id = window.setInterval(() => setToday(todayISO()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  // Save every change to the browser.
  useEffect(() => {
    if (!hydrated) return;
    try {
      const payload: Persisted = { version: 1, data, currentUserId };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Storage can be full or blocked (private mode). The app keeps working in memory.
    }
  }, [data, currentUserId, hydrated]);

  const value = useMemo<CRMContextValue>(() => {
    const userById = indexBy(data.team);
    return {
      data,
      hydrated,
      today,
      currentUserId,
      currentUser: userById.get(currentUserId) ?? data.team[0],
      setCurrentUserId,
      actions,
      resetDemo: () => {
        const t = todayISO();
        setToday(t);
        setData(buildSeed(t));
        if (typeof window !== "undefined") window.dispatchEvent(new Event("northlight-crm:reset"));
      },
      userById,
      clientById: indexBy(data.clients),
      contactById: indexBy(data.contacts),
      campaignById: indexBy(data.campaigns),
      leadById: indexBy(data.leads),
      opportunityById: indexBy(data.opportunities),
      projectById: indexBy(data.projects),
      invoiceById: indexBy(data.invoices),
    };
  }, [data, hydrated, today, currentUserId, actions]);

  return <CRMContext.Provider value={value}>{children}</CRMContext.Provider>;
}

export function useCRM(): CRMContextValue {
  const ctx = useContext(CRMContext);
  if (!ctx) throw new Error("useCRM must be used inside <StoreProvider>");
  return ctx;
}
