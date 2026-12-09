"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { AGENCY_NAME } from "@/lib/constants";
import { cn } from "@/lib/format";
import { useCRM } from "@/lib/store";
import { Icon, type IconName } from "@/components/ui/icons";
import { IconButton } from "@/components/ui/primitives";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { canAccessPath, roleLabel } from "@/lib/access";
import { CommandPalette } from "@/components/shell/CommandPalette";

type Dept = "marketing" | "sales" | "finance" | "clients" | "none";

interface NavItem {
  href: string;
  label: string;
  icon: IconName;
  dept: Dept;
}

const NAV: Array<{ group: string; items: NavItem[] }> = [
  {
    group: "Workspace",
    items: [
      { href: "/", label: "Dashboard", icon: "dashboard", dept: "none" },
      { href: "/tasks", label: "Tasks", icon: "tasks", dept: "none" },
    ],
  },
  {
    group: "Departments",
    items: [
      { href: "/marketing", label: "Marketing", icon: "megaphone", dept: "marketing" },
      { href: "/sales", label: "Sales", icon: "funnel", dept: "sales" },
      { href: "/finance", label: "Finance", icon: "receipt", dept: "finance" },
    ],
  },
  {
    group: "Accounts",
    items: [
      { href: "/clients", label: "Clients", icon: "users", dept: "clients" },
      { href: "/reports", label: "Reports", icon: "chart", dept: "none" },
      { href: "/approvals", label: "Approvals", icon: "tasks", dept: "none" },
      { href: "/chat", label: "Department chat", icon: "message", dept: "none" },
      { href: "/team", label: "Team access", icon: "users", dept: "none" },
      { href: "/settings", label: "Settings", icon: "settings", dept: "none" },
    ],
  },
];

const DEPT_DOT: Record<Dept, string> = {
  marketing: "bg-mkt-500",
  sales: "bg-sales-500",
  finance: "bg-fin-500",
  clients: "bg-ochre-500",
  none: "bg-ink-300",
};

function Brand() {
  return (
    <Link href="/" className="brand-logo flex items-center gap-3" aria-label="Northlight Agency CRM home">
      <span className="brand-icon" aria-hidden="true">
        <span className="brand-bar brand-bar-1" />
        <span className="brand-bar brand-bar-2" />
        <span className="brand-bar brand-bar-3" />
      </span>
      <span className="brand-text">
        <span
          className="brand-name"
          onPointerMove={(event) => {
            const bounds = event.currentTarget.getBoundingClientRect();
            const x = ((event.clientX - bounds.left) / bounds.width) * 100;
            const y = ((event.clientY - bounds.top) / bounds.height) * 100;
            event.currentTarget.style.setProperty("--mx", `${x}%`);
            event.currentTarget.style.setProperty("--my", `${y}%`);
          }}
        >
          Northlight
        </span>
        <span className="brand-tagline">
          <span>Agency CRM</span>
          <svg className="brand-rocket" aria-hidden="true" viewBox="0 0 32 24" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="northlightRocket" x1="0" y1="1" x2="1" y2="0">
                <stop stopColor="#1E1B4B" />
                <stop offset=".48" stopColor="#5A4AE3" />
                <stop offset="1" stopColor="#0E6F56" />
              </linearGradient>
            </defs>
            <g transform="rotate(24 16 12)">
              <path d="M18.2 2.1c-4.1 1.2-7.3 4.3-8.9 8.1l-4.1.5-3 3 6.4 1.2 3.7 3.7 1.2 6.4 3-3 .5-4.1c3.8-1.6 6.9-4.8 8.1-8.9L27 2l-9 0.1Z" fill="url(#northlightRocket)" />
              <circle cx="18.7" cy="8.2" r="2.1" fill="#fff" />
              <path d="m8.9 16.7-3.2 3.2M10.5 18.3l-3.2 3.2" stroke="#0E6F56" strokeWidth="1.6" strokeLinecap="round" />
            </g>
          </svg>
        </span>
      </span>
    </Link>
  );
}

type ThemeMode = "light" | "dark" | "system";

function SidebarContent({ pathname, onNavigate, themeMode, onSetTheme }: { pathname: string; onNavigate?: () => void; themeMode: ThemeMode; onSetTheme: (mode: ThemeMode) => void }) {
  const { currentUser, profileDisplayName, storageError, profileRole, profileDepartment } = useCRM();
  const router = useRouter();
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement>(null);
  const accountTriggerRef = useRef<HTMLButtonElement>(null);
  const displayName = profileDisplayName ?? currentUser?.name ?? "Employee";
  const currentRoleLabel = profileRole ? roleLabel(profileRole, profileDepartment) : currentUser?.role;
  const initials = displayName.trim().split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase() || "U";
  const signOut = async () => {
    setAccountMenuOpen(false);
    if (isSupabaseConfigured) await createSupabaseBrowserClient().auth.signOut();
    router.replace("/login");
    router.refresh();
  };
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`));

  useEffect(() => {
    setAccountMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!accountMenuOpen) return;
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (!accountMenuRef.current?.contains(event.target as Node)) setAccountMenuOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setAccountMenuOpen(false);
        accountTriggerRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [accountMenuOpen]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <nav aria-label="Main" className="min-h-0 flex-1 overflow-y-auto px-3 pb-4 pt-5 lg:pt-7">
        {NAV.map((section) => {
          const items = section.items.filter((item) =>
            !isSupabaseConfigured || (profileRole ? canAccessPath(profileRole, profileDepartment, item.href) : item.href === "/"),
          );
          if (!items.length) return null;
          return (
          <div key={section.group} className="mb-5">
            <p className="px-3 pb-1.5 text-xs font-medium text-ink-400">{section.group}</p>
            <ul className="space-y-0.5">
              {items.map((item) => {
                const active = isActive(item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex items-center gap-3 rounded-md border px-3 py-2 text-sm font-medium transition-colors",
                        active ? "border-line bg-ink-50 text-ink" : "border-transparent text-ink-600 hover:border-line hover:bg-ink-50 hover:text-ink",
                      )}
                    >
                      <Icon name={item.icon} className="h-[18px] w-[18px]" />
                      <span className="flex-1">{item.label}</span>
                      {item.dept !== "none" && (
                        <span className={cn("h-1.5 w-1.5 rounded-full", DEPT_DOT[item.dept])} aria-hidden="true" />
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
          );
        })}
      </nav>
      <div className="shrink-0 border-t border-line p-3">
        <div className="relative" ref={accountMenuRef}>
          {accountMenuOpen && (
            <div role="dialog" aria-label="Account options" className="absolute bottom-full left-0 z-50 mb-2 max-h-[min(70dvh,28rem)] w-full overflow-y-auto rounded-xl border border-line bg-white p-3 shadow-xl dark:bg-ink-900">
              <p className="px-1 pb-2 text-xs font-semibold uppercase tracking-wide text-ink-400">Appearance</p>
              <div role="group" aria-label="Choose appearance" className="grid grid-cols-3 gap-1 rounded-lg bg-ink-50 p-1 dark:bg-ink-800">
                {([
                  { mode: "light", label: "Light", icon: "sun" },
                  { mode: "dark", label: "Dark", icon: "moon" },
                  { mode: "system", label: "System", icon: "monitor" },
                ] as const).map((option) => (
                  <button
                    key={option.mode}
                    type="button"
                    aria-pressed={themeMode === option.mode}
                    onClick={() => onSetTheme(option.mode)}
                    className={cn(
                      "flex min-w-0 flex-col items-center gap-1 rounded-md px-1 py-2 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500",
                      themeMode === option.mode ? "bg-white text-ink shadow-sm dark:bg-ink-700 dark:text-white" : "text-ink-500 hover:text-ink dark:text-ink-300",
                    )}
                  >
                    <Icon name={option.icon} className="h-4 w-4" />
                    {option.label}
                  </button>
                ))}
              </div>
              <div className="mt-3 border-t border-line pt-2">
                <button type="button" onClick={signOut} className="flex w-full items-center rounded-md px-2 py-2 text-left text-sm font-medium text-red-600 transition-colors hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:hover:bg-red-950/30">
                  Sign out
                </button>
              </div>
              <p className="mt-2 px-1 text-xs leading-snug text-ink-400">
                {storageError ? "Database connection issue: " + storageError : isSupabaseConfigured ? "Your private workspace is saved to Supabase." : AGENCY_NAME + " workspace is saved in this browser."}
              </p>
            </div>
          )}
          <button
            ref={accountTriggerRef}
            type="button"
            aria-expanded={accountMenuOpen}
            aria-haspopup="dialog"
            onClick={() => setAccountMenuOpen((open) => !open)}
            className="flex w-full items-center gap-3 rounded-xl border border-transparent px-2 py-2 text-left transition-colors hover:border-line hover:bg-ink-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:hover:bg-ink-800"
          >
            <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-violet-100 text-xs font-semibold text-violet-700 dark:bg-violet-900/50 dark:text-violet-200">{initials}</span>
            <span className="min-w-0 flex-1">
              <strong className="block truncate text-sm font-semibold text-ink">{displayName}</strong>
              {currentRoleLabel && <span className="block truncate text-xs text-ink-400">{currentRoleLabel}</span>}
            </span>
            <Icon name="chevronDown" className={cn("h-4 w-4 shrink-0 text-ink-400 transition-transform", accountMenuOpen && "rotate-180")} />
          </button>
        </div>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { hydrated, profileRole, profileDepartment, storageError } = useCRM();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [themeMode, setThemeMode] = useState<ThemeMode>("system");
  const closeRef = useRef<HTMLButtonElement>(null);

  // Close the mobile menu whenever the page changes.
  useEffect(() => {
    const savedSidebar = window.localStorage.getItem("northlight-crm:sidebar") as "open" | "closed" | null;
    if (savedSidebar) setSidebarOpen(savedSidebar === "open");
  }, []);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!isSupabaseConfigured || pathname === "/login" || pathname === "/setup-admin" || !hydrated) return;
    if (!profileRole) router.replace("/login");
    else if (!canAccessPath(profileRole, profileDepartment, pathname)) router.replace("/");
  }, [hydrated, pathname, profileRole, profileDepartment, router]);

  useEffect(() => {
    const saved = window.localStorage.getItem("northlight-crm:theme");
    if (saved === "light" || saved === "dark" || saved === "system") setThemeMode(saved);
  }, []);

  useEffect(() => {
    const syncThemePreference = (event: Event) => {
      const mode = (event as CustomEvent<ThemeMode>).detail;
      if (mode === "light" || mode === "dark" || mode === "system") setThemeMode(mode);
    };
    window.addEventListener("northlight-theme-change", syncThemePreference);
    return () => window.removeEventListener("northlight-theme-change", syncThemePreference);
  }, []);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const applyTheme = () => {
      const isDark = themeMode === "dark" || (themeMode === "system" && media.matches);
      document.documentElement.classList.toggle("dark", isDark);
    };
    applyTheme();
    if (themeMode !== "system") return;
    media.addEventListener("change", applyTheme);
    return () => media.removeEventListener("change", applyTheme);
  }, [themeMode]);

  const setThemePreference = (mode: ThemeMode) => {
    setThemeMode(mode);
    window.localStorage.setItem("northlight-crm:theme", mode);
  };

  const toggleSidebar = () => {
    setSidebarOpen((current) => {
      const next = !current;
      window.localStorage.setItem("northlight-crm:sidebar", next ? "open" : "closed");
      return next;
    });
  };

  useEffect(() => {
    if (!drawerOpen) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [drawerOpen]);

  if (pathname === "/login" || pathname === "/setup-admin") return <>{children}</>;

  if (isSupabaseConfigured && (!hydrated || !profileRole || (pathname === "/team" && profileRole !== "admin" && profileRole !== "super_admin"))) {
    if (hydrated && storageError && !profileRole) return <main className="grid min-h-screen place-items-center bg-ink-50 px-4"><section role="alert" className="max-w-lg rounded-xl border border-amber-200 bg-white p-6 shadow-sm"><h1 className="text-lg font-semibold text-ink">Workspace setup required</h1><p className="mt-2 text-sm text-ink-600">{storageError}</p></section></main>;
    return <div role="status" aria-live="polite" className="grid min-h-screen place-items-center bg-ink-50 text-sm text-ink-500">Loading secure workspace…</div>;
  }

  return (
    <>
      <CommandPalette />
    <div className={cn("min-h-screen transition-[padding] duration-200", sidebarOpen ? "lg:pl-64" : "lg:pl-0")}>
      <aside id="desktop-sidebar" className={cn("fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-line bg-white lg:block", !sidebarOpen && "lg:hidden")}>
        <SidebarContent pathname={pathname} themeMode={themeMode} onSetTheme={setThemePreference} />
      </aside>

      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-white px-4 py-2.5 sm:px-6 lg:px-8">
        <IconButton
          label={sidebarOpen ? "Hide sidebar" : "Show sidebar"}
          icon="menu"
          aria-expanded={sidebarOpen}
          aria-controls="desktop-sidebar"
          className="hidden lg:inline-flex"
          onClick={toggleSidebar}
        />
        <IconButton
          label="Open menu"
          icon="menu"
          aria-expanded={drawerOpen}
          aria-controls="mobile-menu"
          className="lg:hidden"
          onClick={() => setDrawerOpen(true)}
        />
        <div className="ml-auto">
          <Brand />
        </div>
      </header>

      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-ink/40" onClick={() => setDrawerOpen(false)} aria-hidden="true" />
          <div
            id="mobile-menu"
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-white shadow-xl"
          >
            <div className="flex h-12 shrink-0 items-center justify-end border-b border-line px-3">
              <button
                ref={closeRef}
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close menu"
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-ink-500 hover:bg-ink-50"
              >
                <Icon name="close" className="h-4 w-4" />
              </button>
            </div>
            <div className="min-h-0 flex-1">
              <SidebarContent pathname={pathname} onNavigate={() => setDrawerOpen(false)} themeMode={themeMode} onSetTheme={setThemePreference} />
            </div>
          </div>
        </div>
      )}

      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-7xl px-4 py-6 outline-none sm:px-6 lg:px-8 lg:py-8">
        {children}
      </main>
    </div>
    </>
  );
}
