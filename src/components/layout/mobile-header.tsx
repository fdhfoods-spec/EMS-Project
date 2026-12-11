"use client";

import { Bell, Search } from "lucide-react";

import { useNotifications } from "@/hooks/use-notifications";
import { Logo } from "@/components/shared/logo";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { Button } from "@/components/ui/button";
import type { AppAuth } from "@/components/layout/types";

export function MobileHeader({}: { auth: AppAuth }) {
  const { unreadCount } = useNotifications();

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border/60 bg-background/80 px-4 backdrop-blur-xl lg:hidden">
      <Logo className="scale-[0.95] origin-left" />
      <div className="flex items-center gap-0.5">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Search"
          className="rounded-full"
          onClick={() =>
            window.dispatchEvent(new CustomEvent("orbit:open-command"))
          }
        >
          <Search className="size-[18px]" />
        </Button>
        <ThemeToggle />
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Open notifications"
          className="relative rounded-full"
          onClick={() =>
            window.dispatchEvent(new CustomEvent("orbit:open-notifications"))
          }
        >
          <Bell className="size-[18px]" />
          {unreadCount > 0 ? (
            <span className="absolute right-0.5 top-0.5 flex size-4 items-center justify-center rounded-full bg-danger text-[9px] font-bold text-white ring-2 ring-background">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          ) : null}
        </Button>
      </div>
    </header>
  );
}
