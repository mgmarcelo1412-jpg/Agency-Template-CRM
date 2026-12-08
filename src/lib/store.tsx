"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type {
  Campaign,
  AccountRole,
  Client,
  Contact,
  CRMData,
  Department,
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
import { ALL_DEPARTMENTS, createExampleData } from "./exampleData";
import { removeSampleData } from "./removeSampleData";
import { roleLabel } from "./access";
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
  ownData: CRMData;
  /** False until the signed-in user's saved workspace has been loaded. */
  hydrated: boolean;
  storageError: string | null;
  profileRole: AccountRole | null;
  profileDepartment: Department | null;
  reportsToId: ID | null;
  profileDisplayName: string | null;
  showExamples: boolean;
  setShowExamples: (show: boolean) => void;
  today: ISODate;
  currentUserId: ID;
  currentUser: TeamMember | undefined;
  canEditRecord: (collection: keyof CRMData, id: ID) => boolean;
  setCurrentUserId: (id: ID) => void;
  actions: CRMActions;
}

interface Persisted {
  version: 1;
  data: CRMData;
  currentUserId: ID;
}

interface WorkspaceProfile {
  id: ID;
  role: AccountRole;
  department: Department | null;
  reports_to: ID | null;
  display_name: string;
  team_member_id: string | null;
  active: boolean;
}

interface WorkspaceRow { owner_id: ID; data: CRMData }

const MERGE_COLLECTIONS = [
  "team", "clients", "contacts", "campaigns", "leads", "opportunities", "projects",
  "invoices", "expenses", "tasks", "notes", "activities",
] as const;

function mergeWorkspaces(workspaces: CRMData[]): CRMData {
  const merged = emptyData();
  for (const collection of MERGE_COLLECTIONS) {
    const rows = new Map<ID, { id: ID }>();
    for (const workspace of workspaces) {
      for (const row of workspace[collection] as Array<{ id: ID }>) {
        if (!rows.has(row.id)) rows.set(row.id, row);
      }
    }
    (merged[collection] as unknown) = Array.from(rows.values());
  }
  return merged;
}

function normalizeAccountWorkspace(raw: CRMData, profile: WorkspaceProfile): CRMData {
  const workspace = removeSampleData({ ...emptyData(), ...raw });
  const oldMemberId = profile.team_member_id || profile.id;
  const memberId = profile.id;

  if (oldMemberId !== memberId) {
    for (const collection of MERGE_COLLECTIONS) {
      const rows = workspace[collection] as Array<Record<string, unknown>>;
      (workspace[collection] as unknown) = rows.map((row) => ({
        ...row,
        ...(row.ownerId === oldMemberId ? { ownerId: memberId } : {}),
        ...(row.authorId === oldMemberId ? { authorId: memberId } : {}),
        ...(row.actorId === oldMemberId ? { actorId: memberId } : {}),
      }));
    }
  }

  const initials = profile.display_name.trim().split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase() || "U";
  workspace.team = [
    ...workspace.team.filter((member) => member.id !== memberId && member.id !== oldMemberId),
    { id: memberId, name: profile.display_name, role: roleLabel(profile.role, profile.department), initials, tone: "violet" },
  ];
  return workspace;
}

const CRMContext = createContext<CRMContextValue | null>(null);

function indexBy<T extends { id: ID }>(items: T[]): Map<ID, T> {
  return new Map(items.map((item) => [item.id, item]));
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [ownData, setOwnData] = useState<CRMData>(emptyData);
  const [reportedData, setReportedData] = useState<CRMData[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [profileRole, setProfileRole] = useState<AccountRole | null>(null);
  const [profileDepartment, setProfileDepartment] = useState<Department | null>(null);
  const [reportsToId, setReportsToId] = useState<ID | null>(null);
  const [profileDisplayName, setProfileDisplayName] = useState<string | null>(null);
  const [showExamples, setShowExamplesState] = useState(true);
  const [examplesPreferenceReady, setExamplesPreferenceReady] = useState(false);
  const [today, setToday] = useState<ISODate>("2000-01-01");
  const [currentUserId, setCurrentUserId] = useState<ID>("");

  // Actions read the latest data and user through refs so the actions object never changes.
  const dataRef = useRef(ownData);
  dataRef.current = ownData;
  const userRef = useRef(currentUserId);
  userRef.current = currentUserId;
  const actions = useMemo(
    () => createActions(setOwnData, () => dataRef.current, () => userRef.current),
    [],
  );

  const examplesStorageKey = `${STORAGE_KEY}:examples:${currentUserId || "local"}`;
  useEffect(() => {
    if (!hydrated) {
      setExamplesPreferenceReady(false);
      return;
    }
    try {
      const saved = window.localStorage.getItem(examplesStorageKey);
      setShowExamplesState(saved === null ? true : saved === "true");
    } catch {
      setShowExamplesState(true);
    }
    setExamplesPreferenceReady(true);
  }, [examplesStorageKey, hydrated]);

  const setShowExamples = useCallback((show: boolean) => {
    setShowExamplesState(show);
    setExamplesPreferenceReady(true);
    try {
      window.localStorage.setItem(examplesStorageKey, String(show));
    } catch {
      // The setting still applies for this session if browser storage is unavailable.
    }
  }, [examplesStorageKey]);

  const examples = useMemo(
    () => {
      if (!examplesPreferenceReady || !showExamples) return emptyData();
      const visibleDepartments = !profileRole || profileRole === "super_admin" || profileRole === "admin"
        ? ALL_DEPARTMENTS
        : profileDepartment ? [profileDepartment] : [];
      return createExampleData(today, currentUserId, visibleDepartments);
    },
    [examplesPreferenceReady, showExamples, today, currentUserId, profileRole, profileDepartment],
  );
  const data = useMemo(() => mergeWorkspaces([ownData, ...reportedData, examples]), [ownData, reportedData, examples]);
  const canEditRecord = useMemo(() => {
    const ownIds = new Map<keyof CRMData, Set<ID>>();
    for (const collection of MERGE_COLLECTIONS) {
      ownIds.set(collection, new Set((ownData[collection] as Array<{ id: ID }>).map((row) => row.id)));
    }
    return (collection: keyof CRMData, id: ID) => ownIds.get(collection)?.has(id) ?? false;
  }, [ownData]);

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
        setOwnData(removeSampleData({ ...emptyData(), ...saved.data }));
        if (saved.currentUserId) setCurrentUserId(saved.currentUserId);
      } else {
        setOwnData(emptyData());
      }
      setReportedData([]);
      setProfileRole(null);
      setProfileDepartment(null);
      setReportsToId(null);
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
            setOwnData(emptyData());
            setReportedData([]);
            setProfileRole(null);
            setProfileDepartment(null);
            setReportsToId(null);
            setProfileDisplayName(null);
            setStorageError(null);
            setHydrated(true);
          }
          return;
        }
        const [{ data: records, error: dataError }, { data: profiles, error: profileError }] = await Promise.all([
          supabase.from("private_workspace_data").select("owner_id, data"),
          supabase.from("profiles").select("id, role, active, display_name, team_member_id, department, reports_to"),
        ]);
        if (dataError) throw dataError;
        if (profileError) throw profileError;
        if (cancelled) return;
        const profile = (profiles as WorkspaceProfile[] | null)?.find((candidate) => candidate.id === user.id);
        if (!profile || !profile.active || !["super_admin", "admin", "department_head", "employee"].includes(profile.role)) {
          setOwnData(emptyData());
          setReportedData([]);
          setProfileRole(null);
          setProfileDepartment(null);
          setReportsToId(null);
          setProfileDisplayName(null);
          setHydrated(true);
          return;
        }
        setProfileRole(profile.role);
        setProfileDepartment(profile.department);
        setReportsToId(profile.reports_to);
        setProfileDisplayName(profile.display_name);
        const profilesById = new Map((profiles as WorkspaceProfile[] | null ?? []).map((item) => [item.id, item]));
        const workspaceByOwner = new Map((records as WorkspaceRow[] | null ?? []).map((row) => [row.owner_id, row.data]));
        const ownWorkspace = normalizeAccountWorkspace(workspaceByOwner.get(user.id) ?? emptyData(), profile);
        const reportWorkspaces = Array.from(workspaceByOwner.entries())
          .filter(([ownerId]) => ownerId !== user.id)
          .flatMap(([ownerId, workspace]) => {
            const ownerProfile = profilesById.get(ownerId);
            return ownerProfile?.active ? [normalizeAccountWorkspace(workspace, ownerProfile)] : [];
          });
        setOwnData(ownWorkspace);
        setReportedData(reportWorkspaces);
        setCurrentUserId(user.id);
        setStorageError(null);
        setHydrated(true);
      } catch (error) {
        if (cancelled) return;
        setStorageError(error instanceof Error ? error.message : "Could not read your private workspace.");
        setOwnData(emptyData());
        setReportedData([]);
        setProfileRole(null);
        setProfileDepartment(null);
        setReportsToId(null);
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
        setProfileDepartment(null);
        setReportsToId(null);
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
        const payload: Persisted = { version: 1, data: ownData, currentUserId };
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
          { owner_id: user.id, data: ownData, updated_by: user.id, updated_at: new Date().toISOString() },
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
  }, [ownData, currentUserId, hydrated, profileRole]);

  const value = useMemo<CRMContextValue>(() => {
    const userById = indexBy(ownData.team);
    return {
      data,
      ownData,
      hydrated,
      storageError,
      profileRole,
      profileDepartment,
      reportsToId,
      profileDisplayName,
      showExamples,
      setShowExamples,
      today,
      currentUserId,
      currentUser: userById.get(currentUserId) ?? ownData.team[0],
      canEditRecord,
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
  }, [data, ownData, hydrated, storageError, profileRole, profileDepartment, reportsToId, profileDisplayName, showExamples, setShowExamples, today, currentUserId, canEditRecord, actions]);

  return <CRMContext.Provider value={value}>{children}</CRMContext.Provider>;
}

export function useCRM(): CRMContextValue {
  const ctx = useContext(CRMContext);
  if (!ctx) throw new Error("useCRM must be used inside <StoreProvider>");
  return ctx;
}
