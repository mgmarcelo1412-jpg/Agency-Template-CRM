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
import { emptyData } from "./emptyData";
import { removeSampleData } from "./removeSampleData";
import { isSupabaseConfigured } from "./supabase/config";
import { createSupabaseBrowserClient } from "./supabase/client";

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
  /** False until the signed-in user's saved workspace has been loaded. */
  hydrated: boolean;
  storageError: string | null;
  profileRole: "admin" | "employee" | null;
  profileDisplayName: string | null;
  today: ISODate;
  currentUserId: ID;
  currentUser: TeamMember | undefined;
  setCurrentUserId: (id: ID) => void;
  actions: CRMActions;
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
  const [storageError, setStorageError] = useState<string | null>(null);
  const [profileRole, setProfileRole] = useState<"admin" | "employee" | null>(null);
  const [profileDisplayName, setProfileDisplayName] = useState<string | null>(null);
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
    let cancelled = false;
    let loadedUserId: string | null | undefined;
    const supabase = isSupabaseConfigured ? createSupabaseBrowserClient() : null;
    const loadLocal = (): Persisted | null => {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        return raw ? JSON.parse(raw) as Persisted : null;
      } catch {
        return null;
      }
    };
    const useLocal = () => {
      const saved = loadLocal();
      if (saved && saved.version === 1 && saved.data && Array.isArray(saved.data.clients)) {
        setData(removeSampleData({ ...emptyData(), ...saved.data }));
        if (saved.currentUserId) setCurrentUserId(saved.currentUserId);
      } else {
        setData(emptyData());
      }
      setProfileRole(null);
      setProfileDisplayName(null);
      setHydrated(true);
    };

    async function loadWorkspace() {
      if (!isSupabaseConfigured) {
        useLocal();
        return;
      }
      try {
        if (!supabase) return;
        const { data: { user } } = await supabase.auth.getUser();
        const userId = user?.id ?? null;
        if (loadedUserId === userId) return;
        loadedUserId = userId;
        if (!user) {
          if (!cancelled) {
            setData(emptyData());
            setProfileRole(null);
            setProfileDisplayName(null);
            setStorageError(null);
            setHydrated(true);
          }
          return;
        }
        const [{ data: record, error: dataError }, { data: profile, error: profileError }] = await Promise.all([
          supabase.from("private_workspace_data").select("data").eq("owner_id", user.id).maybeSingle(),
          supabase.from("profiles").select("role, active, display_name, team_member_id").eq("id", user.id).maybeSingle(),
        ]);
        if (dataError) throw dataError;
        if (profileError) throw profileError;
        if (cancelled) return;
        if (!profile || !profile.active || !["admin", "employee"].includes(profile.role)) {
          setData(emptyData());
          setProfileRole(null);
          setProfileDisplayName(null);
          setHydrated(true);
          return;
        }
        setProfileRole(profile.role);
        setProfileDisplayName(profile.display_name);
        const workspace = record?.data && Array.isArray(record.data.clients)
          ? removeSampleData({ ...emptyData(), ...record.data })
          : emptyData();
        const memberId = profile.team_member_id || user.id;
        const initials = profile.display_name.trim().split(/\s+/).map((part: string) => part[0]).slice(0, 2).join("").toUpperCase() || "U";
        workspace.team = [
          ...workspace.team.filter((member) => member.id !== memberId),
          {
            id: memberId,
            name: profile.display_name,
            role: profile.role === "admin" ? "Workspace Admin" : "Employee",
            initials,
            tone: "violet",
          },
        ];
        setData(workspace);
        setCurrentUserId(memberId);
        setStorageError(null);
        setHydrated(true);
      } catch (error) {
        if (cancelled) return;
        setStorageError(error instanceof Error ? error.message : "Could not read your private workspace.");
        setData(emptyData());
        setProfileRole(null);
        setProfileDisplayName(null);
        setHydrated(true);
      }
    }

    void loadWorkspace();
    const subscription = supabase?.auth.onAuthStateChange((_event, session) => {
      const nextUserId = session?.user?.id ?? null;
      if (nextUserId !== loadedUserId) {
        setHydrated(false);
        setProfileRole(null);
        setProfileDisplayName(null);
      }
      window.setTimeout(() => { void loadWorkspace(); }, 0);
    }).data.subscription;
    return () => {
      cancelled = true;
      subscription?.unsubscribe();
    };
  }, []);

  // Keep "today" fresh if the tab stays open past midnight.
  useEffect(() => {
    const id = window.setInterval(() => setToday(todayISO()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  // Save changes to this signed-in user's private database workspace.
  useEffect(() => {
    if (!hydrated) return;
    if (!isSupabaseConfigured) {
      try {
        const payload: Persisted = { version: 1, data, currentUserId };
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      } catch {
        // Storage can be full or blocked. The app keeps working in memory.
      }
      return;
    }
    let cancelled = false;
    const timeout = window.setTimeout(async () => {
      try {
        const supabase = createSupabaseBrowserClient();
        const { data: { user } } = await supabase.auth.getUser();
        if (!user || !profileRole || cancelled) return;
        const { error } = await supabase.from("private_workspace_data").upsert(
          { owner_id: user.id, data, updated_by: user.id, updated_at: new Date().toISOString() },
          { onConflict: "owner_id" },
        );
        if (error) throw error;
        if (!cancelled) setStorageError(null);
      } catch (error) {
        if (!cancelled) setStorageError(error instanceof Error ? error.message : "Could not save to your private workspace.");
      }
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
    };
  }, [data, currentUserId, hydrated, profileRole]);

  const value = useMemo<CRMContextValue>(() => {
    const userById = indexBy(data.team);
    return {
      data,
      hydrated,
      storageError,
      profileRole,
      profileDisplayName,
      today,
      currentUserId,
      currentUser: userById.get(currentUserId) ?? data.team[0],
      setCurrentUserId,
      actions,
      userById,
      clientById: indexBy(data.clients),
      contactById: indexBy(data.contacts),
      campaignById: indexBy(data.campaigns),
      leadById: indexBy(data.leads),
      opportunityById: indexBy(data.opportunities),
      projectById: indexBy(data.projects),
      invoiceById: indexBy(data.invoices),
    };
  }, [data, hydrated, storageError, profileRole, profileDisplayName, today, currentUserId, actions]);

  return <CRMContext.Provider value={value}>{children}</CRMContext.Provider>;
}

export function useCRM(): CRMContextValue {
  const ctx = useContext(CRMContext);
  if (!ctx) throw new Error("useCRM must be used inside <StoreProvider>");
  return ctx;
}
