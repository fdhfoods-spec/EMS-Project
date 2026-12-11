"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, Search } from "lucide-react";

import { getPageTitle } from "@/lib/constants";
import { useAttendance } from "@/hooks/use-attendance";
import { formatMinutesAsHours } from "@/lib/utils";
import { StatusDot } from "@/components/ui/status-dot";
import { Separator } from "@/components/ui/separator";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { NotificationPopover } from "@/components/layout/notification-popover";
import { UserMenu } from "@/components/layout/user-menu";
import type { AppAuth } from "@/components/layout/types";

function AttendanceChip() {
  const { state, workedMinutes, isLoading, isReady } = useAttendance();
  const isWorking = state.status === "working";
  const isCheckedOut = state.status === "checked-out";

  return (
    <Link
      href="/attendance"
      className="mr-1 hidden items-center gap-2 rounded-full border border-border/70 bg-card/60 px-3 py-1.5 text-[11px] font-semibold text-muted-foreground shadow-sm transition-colors hover:border-primary/25 hover:text-foreground xl:flex"
    >
      <StatusDot
        tone={isWorking ? "success" : isCheckedOut ? "info" : "muted"}
        pulse={isWorking}
      />
      {!isReady && isLoading ? (
        "Syncing…"
      ) : isWorking ? (
        <>
          Working
          <span className="text-foreground/80">
            · {formatMinutesAsHours(workedMinutes)}
          </span>
        </>
      ) : isCheckedOut ? (
        "Checked out"
      ) : (
        "Not checked in"
      )}
    </Link>
  );
}

export function Topbar({ auth }: { auth: AppAuth }) {
  const pathname = usePathname();
  const title = getPageTitle(pathname);

  return (
    <header className="sticky top-0 z-30 hidden h-[68px] shrink-0 items-center gap-4 border-b border-border/60 bg-background/70 px-6 backdrop-blur-xl lg:flex lg:px-8">
      <div className="flex min-w-0 items-center gap-2 text-[13px]">
        <span className="hidden font-semibold text-muted-foreground/60 2xl:inline">
          Orbit
        </span>
        <ChevronRight className="hidden size-3.5 text-muted-foreground/35 2xl:inline" />
        <span className="truncate font-bold tracking-tight text-foreground">
          {title}
        </span>
      </div>

      <div className="flex flex-1 justify-center px-2">
        <button
          type="button"
          onClick={() =>
            window.dispatchEvent(new CustomEvent("orbit:open-command"))
          }
          className="group flex h-9 w-full max-w-[420px] items-center gap-2.5 rounded-full border border-border/70 bg-card/60 px-3.5 text-[12.5px] text-muted-foreground shadow-sm transition-all duration-200 hover:border-primary/25 hover:bg-card hover:shadow-soft"
        >
          <Search className="size-3.5 transition-colors group-hover:text-primary" />
          <span className="flex-1 truncate text-left">
            Search people, ideas, anything…
          </span>
          <kbd className="rounded-md border border-border/70 bg-secondary/70 px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground/80">
            ⌘K
          </kbd>
        </button>
      </div>

      <div className="flex items-center gap-1">
        <AttendanceChip />
        <ThemeToggle />
        <NotificationPopover />
        <Separator orientation="vertical" className="mx-1.5 h-6" />
        <UserMenu auth={auth} />
      </div>
    </header>
  );
}
