"use client";

import type { ReactNode } from "react";
import { useCRM } from "@/lib/store";

function PageSkeleton() {
  return (
    <div role="status" aria-busy="true">
      <span className="sr-only">Loading your workspace</span>
      <div className="mb-6 h-8 w-56 rounded-md bg-ink-100 motion-safe:animate-pulse" />
      <div className="grid gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-28 rounded-lg bg-ink-100/70 motion-safe:animate-pulse" />
        ))}
      </div>
      <div className="mt-4 h-72 rounded-lg bg-ink-100/70 motion-safe:animate-pulse" />
    </div>
  );
}

/** Shows a loading skeleton until the saved (or demo) data has been read from the browser. */
export function Hydrated({ children }: { children: ReactNode }) {
  const { hydrated } = useCRM();
  if (!hydrated) return <PageSkeleton />;
  return <>{children}</>;
}
