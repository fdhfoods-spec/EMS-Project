"use client";

import Link from "next/link";
import {
  Bell,
  CheckCheck,
  Clock3,
  Heart,
  Lightbulb,
  Megaphone,
  Sparkles,
  Trophy,
} from "lucide-react";

import { useNotifications } from "@/hooks/use-notifications";
import { cn, formatRelativeTime } from "@/lib/utils";
import type { NotificationType } from "@/types";

const typeMeta: Record<
  NotificationType,
  { icon: typeof Bell; className: string }
> = {
  attendance: { icon: Clock3, className: "bg-info-soft text-info" },
  announcement: { icon: Megaphone, className: "bg-primary-soft text-primary" },
  challenge: { icon: Trophy, className: "bg-warning-soft text-warning" },
  social: { icon: Heart, className: "bg-danger-soft text-danger" },
  system: { icon: Sparkles, className: "bg-secondary text-muted-foreground" },
  idea: { icon: Lightbulb, className: "bg-success-soft text-success" },
};

export function NotificationsPanel({
  onNavigate,
  className,
}: {
  onNavigate?: () => void;
  className?: string;
}) {
  const { notifications, unreadCount, markAllRead, markRead } = useNotifications();

  return (
    <div className={cn("flex flex-col", className)}>
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <div>
          <p className="text-sm font-bold tracking-tight">Notifications</p>
          <p className="text-[11px] text-muted-foreground">
            {unreadCount > 0
              ? `${unreadCount} unread update${unreadCount === 1 ? "" : "s"}`
              : "You're all caught up"}
          </p>
        </div>
        <button
          type="button"
          onClick={markAllRead}
          disabled={unreadCount === 0}
          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[11px] font-semibold text-primary transition-colors hover:bg-primary-soft disabled:cursor-default disabled:text-muted-foreground disabled:hover:bg-transparent"
        >
          <CheckCheck className="size-3.5" />
          Mark all read
        </button>
      </div>

      <div className="hide-scrollbar max-h-[min(420px,60vh)] overflow-y-auto px-1.5 pb-1.5">
        {notifications.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-10 text-center">
            <span className="grid size-11 place-items-center rounded-2xl bg-secondary text-muted-foreground">
              <Bell className="size-5" />
            </span>
            <p className="mt-3 text-sm font-semibold">No notifications yet</p>
            <p className="mt-1 text-[12px] text-muted-foreground">
              New updates will appear here.
            </p>
          </div>
        ) : (
          notifications.map((notification) => {
            const meta = typeMeta[notification.type] ?? typeMeta.system;
            const Icon = meta.icon;
            return (
              <Link
                key={notification.id}
                href={notification.href ?? "/workspace"}
                onClick={() => {
                  markRead(notification.id);
                  onNavigate?.();
                }}
                className={cn(
                  "group relative flex gap-3 rounded-xl px-2.5 py-2.5 transition-colors hover:bg-secondary/70",
                  !notification.read && "bg-primary/[0.035]",
                )}
              >
                <span
                  className={cn(
                    "mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl",
                    meta.className,
                  )}
                >
                  <Icon className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-start justify-between gap-2">
                    <span className="text-[12.5px] font-semibold leading-snug text-foreground">
                      {notification.title}
                    </span>
                    {!notification.read ? (
                      <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" />
                    ) : null}
                  </span>
                  <span className="mt-0.5 line-clamp-2 block text-[11.5px] leading-snug text-muted-foreground">
                    {notification.description}
                  </span>
                  <span className="mt-1 block text-[10.5px] font-medium text-muted-foreground/70">
                    {formatRelativeTime(notification.timestamp)}
                  </span>
                </span>
              </Link>
            );
          })
        )}
      </div>
    </div>
  );
}
