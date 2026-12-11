"use client";

import { useEffect, useState } from "react";

import { cn } from "@/lib/utils";
import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import { MobileHeader } from "@/components/layout/mobile-header";
import { MobileNav } from "@/components/layout/mobile-nav";
import { CommandPalette } from "@/components/layout/command-palette";
import type { AppAuth } from "@/components/layout/types";

const SIDEBAR_KEY = "orbit:sidebar-collapsed";

export function AppShell({
  children,
  auth,
}: {
  children: React.ReactNode;
  auth: AppAuth;
}) {
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem(SIDEBAR_KEY) === "1");
    } catch {
      // Ignore unavailable storage.
    }
  }, []);

  const toggleSidebar = () => {
    setCollapsed((previous) => {
      const next = !previous;
      try {
        window.localStorage.setItem(SIDEBAR_KEY, next ? "1" : "0");
      } catch {
        // Ignore unavailable storage.
      }
      return next;
    });
  };

  return (
    <div className="app-aurora min-h-dvh">
      <Sidebar collapsed={collapsed} onToggle={toggleSidebar} auth={auth} />
      <div
        className={cn(
          "flex min-h-dvh flex-col transition-[padding] duration-300 ease-out",
          collapsed ? "lg:pl-[88px]" : "lg:pl-[264px]",
        )}
      >
        <MobileHeader auth={auth} />
        <Topbar auth={auth} />
        <main className="flex-1 px-4 pb-28 pt-5 sm:px-6 sm:pt-6 lg:px-8 lg:pb-12 lg:pt-7">
          <div className="mx-auto w-full max-w-[1440px]">{children}</div>
        </main>
      </div>
      <MobileNav auth={auth} />
      <CommandPalette auth={auth} />
    </div>
  );
}
