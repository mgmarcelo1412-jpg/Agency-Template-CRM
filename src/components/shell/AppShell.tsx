"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { AGENCY_NAME } from "@/lib/constants";
import { cn } from "@/lib/format";
import { useCRM } from "@/lib/store";
import { Icon, type IconName } from "@/components/ui/icons";
import { ConfirmDialog } from "@/components/ui/Modal";
import { Button, IconButton } from "@/components/ui/primitives";
import { useLiveSimulator } from "@/lib/live/LiveSimulatorProvider";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";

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
      { href: "/team", label: "Team access", icon: "users", dept: "none" },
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

type Theme = "light" | "dark";

function SidebarContent({ pathname, onNavigate, theme, onToggleTheme }: { pathname: string; onNavigate?: () => void; theme: Theme; onToggleTheme: () => void }) {
  const { currentUser, resetDemo, storageError, profileRole } = useCRM();
  const { enabled: liveDemoEnabled, setEnabled: setLiveDemoEnabled } = useLiveSimulator();
  const [confirmReset, setConfirmReset] = useState(false);
  const router = useRouter();
  const signOut = async () => {
    if (isSupabaseConfigured) await createSupabaseBrowserClient().auth.signOut();
    router.replace("/login");
    router.refresh();
  };
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`));

  return (
    <div className="flex h-full flex-col">
      <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 pb-4 pt-5 lg:pt-7">
        {NAV.map((section) => {
          const items = section.items.filter((item) => item.href !== "/team" || !isSupabaseConfigured || profileRole === "admin");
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
      <div className="space-y-3 border-t border-line px-4 py-4">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <span className="block text-xs text-ink-400">Signed in as</span>
            <strong className="block truncate text-sm font-medium text-ink">{currentUser?.name ?? "Employee"}</strong>
          </div>
          <Button size="sm" variant="ghost" onClick={signOut}>Sign out</Button>
        </div>
        <Button size="sm" className="w-full" onClick={() => setConfirmReset(true)}>
          <Icon name="reset" className="h-3.5 w-3.5" />
          Reset demo data
        </Button>
        <Button size="sm" variant="ghost" className="w-full justify-start" onClick={onToggleTheme} aria-pressed={theme === "dark"}>
          <Icon name={theme === "dark" ? "sun" : "moon"} className="h-3.5 w-3.5" />
          {theme === "dark" ? "Use light mode" : "Use dark mode"}
        </Button>
        <button
          type="button"
          onClick={() => setLiveDemoEnabled(!liveDemoEnabled)}
          aria-pressed={liveDemoEnabled}
          className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-xs font-medium text-ink-600 transition-colors hover:bg-ink-50 focus-visible:outline-2"
        >
          <span className="inline-flex items-center gap-2">
            <span className={cn("h-2 w-2 rounded-full", liveDemoEnabled ? "bg-fin-500" : "bg-ink-300")} aria-hidden="true" />
            Live demo: {liveDemoEnabled ? "On" : "Off"}
          </span>
          <span className="text-ink-400">{liveDemoEnabled ? "Pause" : "Resume"}</span>
        </button>
        <p className="text-xs leading-snug text-ink-400">
          {storageError ? "Database connection issue: " + storageError : isSupabaseConfigured ? "Your private workspace is saved to Supabase." : AGENCY_NAME + " demo data is saved in this browser."}
        </p>
      </div>
      <ConfirmDialog
        open={confirmReset}
        title="Reset demo data?"
        message="This replaces everything in the workspace with the original sample data. Changes you made will be lost."
        confirmLabel="Reset"
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          resetDemo();
          setConfirmReset(false);
          onNavigate?.();
        }}
      />
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { hydrated, profileRole } = useCRM();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [theme, setTheme] = useState<Theme>("light");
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
    else if (pathname === "/team" && profileRole !== "admin") router.replace("/");
  }, [hydrated, pathname, profileRole, router]);

  useEffect(() => {
    const saved = window.localStorage.getItem("northlight-crm:theme") as Theme | null;
    const initial = saved === "dark" || saved === "light" ? saved : (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    setTheme(initial);
    document.documentElement.classList.toggle("dark", initial === "dark");
  }, []);

  const toggleTheme = () => {
    setTheme((current) => {
      const next = current === "dark" ? "light" : "dark";
      window.localStorage.setItem("northlight-crm:theme", next);
      document.documentElement.classList.toggle("dark", next === "dark");
      return next;
    });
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

  if (isSupabaseConfigured && (!hydrated || !profileRole || (pathname === "/team" && profileRole !== "admin"))) {
    return <div role="status" aria-live="polite" className="grid min-h-screen place-items-center bg-ink-50 text-sm text-ink-500">Loading secure workspace…</div>;
  }

  return (
    <div className={cn("min-h-screen transition-[padding] duration-200", sidebarOpen ? "lg:pl-64" : "lg:pl-0")}>
      <aside id="desktop-sidebar" className={cn("fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-line bg-white lg:block", !sidebarOpen && "lg:hidden")}>
        <SidebarContent pathname={pathname} theme={theme} onToggleTheme={toggleTheme} />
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
            className="absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-white shadow-xl"
          >
            <div className="flex h-12 items-center justify-end border-b border-line px-3">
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
            <SidebarContent pathname={pathname} onNavigate={() => setDrawerOpen(false)} theme={theme} onToggleTheme={toggleTheme} />
          </div>
        </div>
      )}

      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-7xl px-4 py-6 outline-none sm:px-6 lg:px-8 lg:py-8">
        {children}
      </main>
    </div>
  );
}
