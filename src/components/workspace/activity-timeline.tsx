import Link from "next/link";
import {
  ArrowUpRight,
  CheckCircle2,
  Fingerprint,
  Heart,
  Lightbulb,
  Trophy,
  Video,
} from "lucide-react";

import { activityFeed } from "@/lib/mock-data/activity";
import { cn, formatRelativeTime } from "@/lib/utils";
import type { ActivityType } from "@/types";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { StatusDot } from "@/components/ui/status-dot";

const typeMeta: Record<
  ActivityType,
  { icon: typeof CheckCircle2; className: string }
> = {
  task: { icon: CheckCircle2, className: "bg-success-soft text-success" },
  social: { icon: Heart, className: "bg-danger-soft text-danger" },
  idea: { icon: Lightbulb, className: "bg-warning-soft text-warning" },
  meeting: { icon: Video, className: "bg-info-soft text-info" },
  attendance: { icon: Fingerprint, className: "bg-primary-soft text-primary" },
  achievement: { icon: Trophy, className: "bg-warning-soft text-warning" },
  leave: { icon: CheckCircle2, className: "bg-secondary text-muted-foreground" },
};

export function ActivityTimeline() {
  const items = activityFeed.slice(0, 5);

  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex-row items-start justify-between space-y-0 pb-2">
        <div>
          <h2 className="text-[15px] font-semibold tracking-tight sm:text-base">
            Today&apos;s activity
          </h2>
          <p className="mt-0.5 text-[12px] text-muted-foreground">
            A live look at your orbit
          </p>
        </div>
        <Badge variant="outline-muted" size="sm" className="mt-0.5">
          <StatusDot tone="success" pulse />
          Live
        </Badge>
      </CardHeader>
      <CardContent className="pb-4 pt-2">
        <div className="space-y-0.5">
          {items.map((item, index) => {
            const meta = typeMeta[item.type] ?? typeMeta.task;
            const Icon = meta.icon;
            return (
              <Link
                key={item.id}
                href={item.href ?? "/workspace"}
                className="group relative -mx-2 flex gap-3 rounded-2xl p-2 transition-colors hover:bg-secondary/60"
              >
                {index < items.length - 1 ? (
                  <span className="absolute left-[28px] top-[47px] h-[calc(100%-32px)] w-px bg-border/80" />
                ) : null}
                <span
                  className={cn(
                    "relative z-10 mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl ring-1 ring-inset ring-white/5",
                    meta.className,
                  )}
                >
                  <Icon className="size-4" />
                </span>
                <div className="min-w-0 flex-1 pt-0.5">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-[12.5px] font-semibold leading-snug text-foreground/90 transition-colors group-hover:text-foreground">
                      {item.title}
                    </p>
                    <span className="mt-0.5 shrink-0 text-[10px] font-medium text-muted-foreground/70">
                      {formatRelativeTime(item.timestamp)}
                    </span>
                  </div>
                  {item.description ? (
                    <p className="mt-0.5 line-clamp-1 text-[11px] leading-snug text-muted-foreground">
                      {item.description}
                    </p>
                  ) : null}
                </div>
              </Link>
            );
          })}
        </div>
        <Link
          href="/connect"
          className="mt-3 flex items-center justify-center gap-1.5 rounded-xl border border-border/60 bg-secondary/30 py-2 text-[11.5px] font-semibold text-muted-foreground transition-colors hover:border-border hover:bg-secondary hover:text-foreground"
        >
          View full activity
          <ArrowUpRight className="size-3.5" />
        </Link>
      </CardContent>
    </Card>
  );
}
