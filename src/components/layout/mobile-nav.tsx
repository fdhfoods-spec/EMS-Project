"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Home, Plus, Settings2, Users } from "lucide-react";

import { useNotifications } from "@/hooks/use-notifications";
import { cn } from "@/lib/utils";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { NotificationsPanel } from "@/components/layout/notifications-panel";
import { QuickActionSheet } from "@/components/layout/quick-action-sheet";
import type { AppAuth } from "@/components/layout/types";

function MobileNavItem({
  href,
  label,
  icon: Icon,
  active,
}: {
  href: string;
  label: string;
  icon: typeof Home;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group flex flex-col items-center gap-1 rounded-xl py-2 transition-colors",
        active ? "text-primary" : "text-muted-foreground",
      )}
    >
      <span
        className={cn(
          "grid size-8 place-items-center rounded-xl transition-all duration-200",
          active ? "bg-primary-soft" : "group-hover:bg-secondary",
        )}
      >
        <Icon className="size-[19px]" strokeWidth={active ? 2.3 : 1.9} />
      </span>
      <span className="text-[9.5px] font-semibold tracking-[0.01em]">{label}</span>
    </Link>
  );
}

export function MobileNav({ auth }: { auth: AppAuth }) {
  const pathname = usePathname();
  const { unreadCount } = useNotifications();
  const [quickOpen, setQuickOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  useEffect(() => {
    const onOpen = () => setNotificationsOpen(true);
    window.addEventListener("orbit:open-notifications", onOpen);
    return () => window.removeEventListener("orbit:open-notifications", onOpen);
  }, []);

  return (
    <>
      <nav className="fixed inset-x-0 bottom-0 z-40 lg:hidden">
        <div className="border-t border-border/70 bg-background/90 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_30px_-18px_rgba(15,23,42,0.35)] backdrop-blur-2xl">
          <div className="grid h-[64px] grid-cols-5 items-center px-2">
            <MobileNavItem
              href="/workspace"
              label="Home"
              icon={Home}
              active={
                pathname === "/workspace" || pathname === "/"
              }
            />
            <MobileNavItem
              href="/team"
              label="Team"
              icon={Users}
              active={pathname.startsWith("/team")}
            />

            <div className="flex items-center justify-center">
              <button
                type="button"
                onClick={() => setQuickOpen(true)}
                aria-label="Open quick actions"
                className="group relative -mt-7 grid size-14 place-items-center rounded-[20px] bg-[linear-gradient(140deg,hsl(var(--primary)),hsl(258_88%_64%)_60%,hsl(var(--info)))] text-white shadow-[0_14px_30px_-10px_hsl(var(--primary)/0.75)] ring-4 ring-background transition-transform duration-200 hover:scale-105 active:scale-95"
              >
                <span className="absolute inset-0 rounded-[20px] bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.4),transparent_60%)]" />
                <Plus className="relative size-6 transition-transform duration-300 group-hover:rotate-90" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setNotificationsOpen(true)}
              aria-label="Open notifications"
              className="group relative flex flex-col items-center gap-1 rounded-xl py-2 text-muted-foreground transition-colors hover:text-foreground"
            >
              <span className="relative grid size-8 place-items-center rounded-xl transition-colors group-hover:bg-secondary">
                <Bell className="size-[19px]" strokeWidth={1.9} />
                {unreadCount > 0 ? (
                  <span className="absolute -right-0.5 -top-0.5 grid min-w-4 place-items-center rounded-full bg-danger px-1 text-[8px] font-bold leading-4 text-white ring-2 ring-background">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                ) : null}
              </span>
              <span className="text-[9.5px] font-semibold">Alerts</span>
              <span className="absolute -top-0.5 h-0.5 w-5 rounded-full bg-primary opacity-0 transition-opacity" />
            </button>

            <MobileNavItem
              href="/settings"
              label="Profile"
              icon={Settings2}
              active={pathname.startsWith("/settings")}
            />
          </div>
        </div>
      </nav>

      <QuickActionSheet
        open={quickOpen}
        onOpenChange={setQuickOpen}
        firstName={auth?.profile.firstName ?? null}
      />

      <Sheet open={notificationsOpen} onOpenChange={setNotificationsOpen}>
        <SheetContent
          side="bottom"
          hideClose
          className="pb-[calc(env(safe-area-inset-bottom)+1rem)]"
        >
          <SheetHeader className="pb-2">
            <SheetTitle>Notifications</SheetTitle>
            <SheetDescription>
              Everything happening across your workspace.
            </SheetDescription>
          </SheetHeader>
          <NotificationsPanel onNavigate={() => setNotificationsOpen(false)} />
        </SheetContent>
      </Sheet>
    </>
  );
}
