"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { AGENCY_NAME } from "@/lib/constants";
import { cn } from "@/lib/format";
import { useCRM } from "@/lib/store";
import { Icon, type IconName } from "@/components/ui/icons";
import { ConfirmDialog } from "@/components/ui/Modal";
import { Button, IconButton } from "@/components/ui/primitives";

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
    ],
  },
];

const DEPT_ACTIVE: Record<Dept, string> = {
  marketing: "border-mkt-500 bg-mkt-50 text-mkt-700",
  sales: "border-sales-500 bg-sales-50 text-sales-700",
  finance: "border-fin-500 bg-fin-50 text-fin-700",
  clients: "border-ochre-500 bg-ochre-50 text-ochre-700",
  none: "border-ink bg-ink-50 text-ink",
};
const DEPT_DOT: Record<Dept, string> = {
  marketing: "bg-mkt-500",
  sales: "bg-sales-500",
  finance: "bg-fin-500",
  clients: "bg-ochre-500",
  none: "bg-ink-300",
};

function Brand() {
  return (
    <Link href="/" className="flex items-center gap-2.5">
      <svg viewBox="0 0 24 24" className="h-7 w-7" aria-hidden="true">
        <rect x="2.5" y="11" width="5" height="10" rx="1.5" fill="#5A3DD1" />
        <rect x="9.5" y="6" width="5" height="15" rx="1.5" fill="#095C99" />
        <rect x="16.5" y="2" width="5" height="19" rx="1.5" fill="#0C7250" />
      </svg>
      <span className="leading-tight">
        <span className="block text-sm font-semibold text-ink">Northlight</span>
        <span className="block text-xs text-ink-500">Agency CRM</span>
      </span>
    </Link>
  );
}

type Theme = "light" | "dark";

function SidebarContent({ pathname, onNavigate, theme, onToggleTheme }: { pathname: string; onNavigate?: () => void; theme: Theme; onToggleTheme: () => void }) {
  const { data, currentUserId, setCurrentUserId, resetDemo } = useCRM();
  const [confirmReset, setConfirmReset] = useState(false);
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`));

  return (
    <div className="flex h-full flex-col">
      <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 pb-4">
        {NAV.map((section) => (
          <div key={section.group} className="mb-5">
            <p className="px-3 pb-1.5 text-xs font-medium text-ink-400">{section.group}</p>
            <ul className="space-y-0.5">
              {section.items.map((item) => {
                const active = isActive(item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex items-center gap-3 rounded-md border-l-2 px-3 py-2 text-sm font-medium transition-colors",
                        active ? DEPT_ACTIVE[item.dept] : "border-transparent text-ink-600 hover:bg-ink-50 hover:text-ink",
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
        ))}
      </nav>
      <div className="space-y-3 border-t border-line px-4 py-4">
        <div>
          <label htmlFor="acting-as" className="mb-1 block text-xs font-medium text-ink-500">
            Working as
          </label>
          <select
            id="acting-as"
            value={currentUserId}
            onChange={(e) => setCurrentUserId(e.target.value)}
            className="block w-full rounded-md border border-line bg-white px-2.5 py-1.5 text-sm text-ink"
          >
            {data.team.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name}
              </option>
            ))}
          </select>
        </div>
        <Button size="sm" className="w-full" onClick={() => setConfirmReset(true)}>
          <Icon name="reset" className="h-3.5 w-3.5" />
          Reset demo data
        </Button>
        <Button size="sm" variant="ghost" className="w-full justify-start" onClick={onToggleTheme} aria-pressed={theme === "dark"}>
          <Icon name={theme === "dark" ? "sun" : "moon"} className="h-3.5 w-3.5" />
          {theme === "dark" ? "Use light mode" : "Use dark mode"}
        </Button>
        <p className="text-xs leading-snug text-ink-400">
          {AGENCY_NAME} is a demo workspace. Everything is saved in this browser only.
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
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [theme, setTheme] = useState<Theme>("light");
  const closeRef = useRef<HTMLButtonElement>(null);

  // Close the mobile menu whenever the page changes.
  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  useEffect(() => {
    const savedSidebar = window.localStorage.getItem("northlight-crm:sidebar") as "open" | "closed" | null;
    if (savedSidebar) setSidebarOpen(savedSidebar === "open");
  }, []);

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

  return (
    <div className={cn("min-h-screen transition-[padding] duration-200", sidebarOpen ? "lg:pl-64" : "lg:pl-0")}>
      <aside id="desktop-menu" className={cn("fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-line bg-white lg:block", !sidebarOpen && "lg:hidden")}>
        <SidebarContent pathname={pathname} theme={theme} onToggleTheme={toggleTheme} />
      </aside>

      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-white px-4 py-2.5 sm:px-6 lg:px-8">
        <IconButton
          label={sidebarOpen ? "Hide menu" : "Show menu"}
          icon="menu"
          aria-expanded={sidebarOpen}
          aria-controls="desktop-menu"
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
        <Brand />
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
            <button
              ref={closeRef}
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close menu"
              className="absolute right-3 top-3 inline-flex h-8 w-8 items-center justify-center rounded-md text-ink-500 hover:bg-ink-50"
            >
              <Icon name="close" className="h-4 w-4" />
            </button>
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
