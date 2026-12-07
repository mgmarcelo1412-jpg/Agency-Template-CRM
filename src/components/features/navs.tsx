"use client";

import { SubNav } from "@/components/ui/SubNav";

export function SalesNav() {
  return (
    <SubNav
      label="Sales sections"
      tone="sales"
      items={[
        { href: "/sales", label: "Pipeline" },
        { href: "/sales/leads", label: "Leads" },
        { href: "/sales/contacts", label: "Contacts" },
      ]}
    />
  );
}

export function FinanceNav() {
  return (
    <SubNav
      label="Finance sections"
      tone="fin"
      items={[
        { href: "/finance", label: "Overview" },
        { href: "/finance/invoices", label: "Invoices" },
        { href: "/finance/expenses", label: "Expenses" },
      ]}
    />
  );
}
