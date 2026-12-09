import type { AccountRole, Department } from "./types";

const DEPARTMENT_PATHS: Array<{ prefix: string; department: Department }> = [
  { prefix: "/marketing", department: "marketing" },
  { prefix: "/sales", department: "sales" },
  { prefix: "/finance", department: "finance" },
];

export function canAccessPath(role: AccountRole, department: Department | null, pathname: string): boolean {
  if (role === "super_admin" || role === "admin") return true;
  if (pathname === "/" || pathname === "/tasks" || pathname.startsWith("/tasks/") || pathname === "/clients" || pathname.startsWith("/clients/") || pathname === "/reports" || pathname === "/approvals" || pathname === "/chat" || pathname.startsWith("/chat/") || pathname === "/settings" || pathname.startsWith("/settings/")) return true;
  const restricted = DEPARTMENT_PATHS.find(({ prefix }) => pathname === prefix || pathname.startsWith(`${prefix}/`));
  return Boolean(restricted && department === restricted.department);
}

export function roleLabel(role: AccountRole, department: Department | null): string {
  if (role === "department_head") return `${department ? department[0].toUpperCase() + department.slice(1) : "Department"} Head`;
  if (role === "employee") return `${department ? department[0].toUpperCase() + department.slice(1) : "Unassigned"} Employee`;
  return role === "super_admin" ? "Super Admin" : "Admin";
}
