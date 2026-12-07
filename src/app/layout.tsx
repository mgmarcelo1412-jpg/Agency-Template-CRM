import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { StoreProvider } from "@/lib/store";
import { AppShell } from "@/components/shell/AppShell";
import { LiveSimulatorProvider } from "@/lib/live/LiveSimulatorProvider";

export const metadata: Metadata = {
  title: { default: "Northlight Agency CRM", template: "%s · Northlight CRM" },
  description: "Marketing, sales and finance for a small agency, in one workspace. Demo data only.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#F3F5F4",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-md focus:bg-ink focus:px-3 focus:py-2 focus:text-sm focus:text-white"
        >
          Skip to content
        </a>
        <StoreProvider>
          <LiveSimulatorProvider>
            <AppShell>{children}</AppShell>
          </LiveSimulatorProvider>
        </StoreProvider>
      </body>
    </html>
  );
}
