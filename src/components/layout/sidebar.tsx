"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  Flame,
  LifeBuoy,
  Sparkles,
} from "lucide-react";

import { primaryNav, secondaryNav, type NavItem } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/shared/logo";
import { EmployeeAvatar } from "@/components/shared/employee-avatar";
import type { AppAuth } from "@/components/layout/types";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

function SidebarLink({
  item,
  collapsed,
  active,
}: {
  item: NavItem;
  collapsed: boolean;
  active: boolean;
}) {
  const Icon = item.icon;

  const link = (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group relative flex items-center gap-3 rounded-2xl px-3 py-2.5 text-[13px] font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50",
        collapsed && "justify-center px-0",
        active
          ? "text-primary"
          : "text-muted-foreground hover:bg-secondary/70 hover:text-foreground",
      )}
    >
      {active ? (
        <motion.span
          layoutId="sidebar-active"
          className="absolute inset-0 rounded-2xl bg-primary-soft ring-1 ring-primary/10"
          transition={{ type: "spring", stiffness: 420, damping: 34 }}
        />
      ) : null}
      <Icon
        className={cn(
          "relative z-10 size-[18px] shrink-0 transition-transform duration-200 group-hover:scale-105",
          active ? "text-primary" : "text-muted-foreground/80 group-hover:text-foreground",
        )}
      />
      {!collapsed ? (
        <span className="relative z-10 truncate">{item.label}</span>
      ) : null}
      {!collapsed && item.badge ? (
        <span className="relative z-10 ml-auto rounded-full bg-primary/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.1em] text-primary">
          {item.badge}
        </span>
      ) : null}
      {active && !collapsed && !item.badge ? (
        <span className="relative z-10 ml-auto size-1.5 rounded-full bg-primary" />
      ) : null}
    </Link>
  );

  if (!collapsed) return link;

  return (
    <Tooltip>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent side="right" sideOffset={12}>
        {item.label}
      </TooltipContent>
    </Tooltip>
  );
}

function SidebarSection({
  label,
  items,
  collapsed,
  pathname,
}: {
  label: string;
  items: NavItem[];
  collapsed: boolean;
  pathname: string;
}) {
  return (
    <div>
      <p
        className={cn(
          "px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground/60",
          collapsed && "sr-only",
        )}
      >
        {label}
      </p>
      <div className="space-y-1">
        {items.map((item) => {
          const active =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <SidebarLink
              key={item.href}
              item={item}
              collapsed={collapsed}
              active={active}
            />
          );
        })}
      </div>
    </div>
  );
}

function getDisplayName(auth: AppAuth) {
  if (!auth) return "Demo user";
  const name = `${auth.profile.firstName} ${auth.profile.lastName}`.trim();
  return name || auth.profile.email || "User";
}

export function Sidebar({
  collapsed,
  onToggle,
  auth,
}: {
  collapsed: boolean;
  onToggle: () => void;
  auth: AppAuth;
}) {
  const pathname = usePathname();
  const displayName = getDisplayName(auth);
  const designation = auth?.profile.designation ?? "Workspace member";
  const navItems = {
    primary: primaryNav,
    secondary: secondaryNav.filter(
      (item) => !item.href.startsWith("/admin") || auth?.role === "admin",
    ),
  };

  return (
    <aside
      className={cn(
        "fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-sidebar-border bg-sidebar/85 backdrop-blur-2xl transition-[width] duration-300 ease-out lg:flex",
        collapsed ? "w-[88px]" : "w-[264px]",
      )}
    >
      <div
        className={cn(
          "flex shrink-0 items-center gap-2 px-4",
          collapsed ? "flex-col gap-3 py-4" : "h-16",
        )}
      >
        <Logo compact={collapsed} className={cn(collapsed && "justify-center")} />
        <button
          type="button"
          onClick={onToggle}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className={cn(
            "group flex size-8 shrink-0 items-center justify-center rounded-full border border-border/70 bg-card/60 text-muted-foreground shadow-sm transition-all hover:border-border hover:bg-secondary hover:text-foreground active:scale-95",
            !collapsed && "ml-auto",
          )}
        >
          {collapsed ? (
            <ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5" />
          ) : (
            <ChevronLeft className="size-4 transition-transform group-hover:-translate-x-0.5" />
          )}
        </button>
      </div>

      <nav className="hide-scrollbar flex-1 space-y-7 overflow-y-auto px-3 py-4">
        <SidebarSection
          label="Workspace"
          items={navItems.primary}
          collapsed={collapsed}
          pathname={pathname}
        />
        <SidebarSection
          label="You"
          items={navItems.secondary}
          collapsed={collapsed}
          pathname={pathname}
        />
      </nav>

      <div className="shrink-0 space-y-3 border-t border-sidebar-border/70 p-3">
        {!collapsed ? (
          <Link
            href="/attendance"
            className="group relative block overflow-hidden rounded-2xl border border-border/70 bg-[linear-gradient(135deg,hsl(var(--warning)/0.14),hsl(var(--primary)/0.08))] p-3.5 transition-colors hover:border-primary/25"
          >
            <div className="absolute -right-4 -top-4 size-16 rounded-full bg-warning/20 blur-2xl transition-transform group-hover:scale-125" />
            <div className="relative flex items-center gap-2.5">
              <span className="grid size-9 place-items-center rounded-xl bg-card/80 text-warning shadow-sm">
                <Flame className="size-[18px]" />
              </span>
              <div className="min-w-0">
                <p className="text-[13px] font-bold leading-tight">12-day streak</p>
                <p className="text-[11px] text-muted-foreground">Keep the momentum alive</p>
              </div>
            </div>
            <div className="relative mt-3 h-1.5 overflow-hidden rounded-full bg-card/70">
              <div className="h-full w-[86%] rounded-full bg-[linear-gradient(90deg,hsl(var(--warning)),hsl(18_95%_58%))]" />
            </div>
          </Link>
        ) : (
          <Tooltip>
            <TooltipTrigger asChild>
              <Link
                href="/attendance"
                aria-label="12-day attendance streak"
                className="mx-auto flex size-11 items-center justify-center rounded-2xl bg-warning/12 text-warning transition-colors hover:bg-warning/20"
              >
                <Flame className="size-5" />
              </Link>
            </TooltipTrigger>
            <TooltipContent side="right" sideOffset={12}>
              12-day streak
            </TooltipContent>
          </Tooltip>
        )}

        <button
          type="button"
          onClick={() =>
            window.dispatchEvent(new CustomEvent("orbit:open-command"))
          }
          className={cn(
            "flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-[12.5px] font-semibold text-muted-foreground transition-colors hover:bg-secondary/70 hover:text-foreground",
            collapsed && "justify-center px-0",
          )}
        >
          <LifeBuoy className="size-4 shrink-0" />
          {!collapsed ? (
            <>
              <span>Help & shortcuts</span>
              <kbd className="ml-auto rounded-md border border-border/70 bg-card/70 px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                ⌘K
              </kbd>
            </>
          ) : null}
        </button>

        <Link
          href="/settings"
          className={cn(
            "group flex items-center gap-2.5 rounded-2xl border border-transparent p-2 transition-colors hover:border-border/70 hover:bg-secondary/60",
            collapsed && "justify-center",
          )}
        >
          <EmployeeAvatar
            name={displayName}
            status="online"
            size="sm"
            statusPulse
          />
          {!collapsed ? (
            <div className="min-w-0">
              <p className="truncate text-[12.5px] font-bold leading-tight">
                {displayName}
              </p>
              <p className="truncate text-[10.5px] text-muted-foreground">
                {designation}
              </p>
            </div>
          ) : null}
          {!collapsed ? (
            <Sparkles className="ml-auto size-3.5 text-primary/70" />
          ) : null}
        </Link>
      </div>
    </aside>
  );
}
