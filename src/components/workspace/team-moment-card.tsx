"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Check, Heart } from "lucide-react";
import { toast } from "sonner";

import { featuredMoment, teamMoments } from "@/lib/mock-data/team-moments";
import { getEmployeeById } from "@/lib/mock-data/employees";
import { cn, daysUntil, formatDateShort } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmployeeAvatar } from "@/components/shared/employee-avatar";

const accentStyles = {
  primary: "border-primary/15 bg-[linear-gradient(135deg,hsl(var(--primary)/0.1),hsl(var(--card))_55%)]",
  warning:
    "border-warning/20 bg-[linear-gradient(135deg,hsl(var(--warning)/0.14),hsl(var(--card))_55%)]",
  success:
    "border-success/15 bg-[linear-gradient(135deg,hsl(var(--success)/0.1),hsl(var(--card))_55%)]",
  info: "border-info/15 bg-[linear-gradient(135deg,hsl(var(--info)/0.1),hsl(var(--card))_55%)]",
} as const;

export function TeamMomentCard() {
  const [wished, setWished] = useState(false);
  const employee = getEmployeeById(featuredMoment.employeeId);
  const upcoming = teamMoments.slice(1, 3);
  const days = Math.max(0, daysUntil(featuredMoment.date));

  const sendWishes = () => {
    setWished(true);
    toast.success("Wishes sent to Meera", {
      description: "She'll see your note right on her birthday. 💜",
    });
  };

  return (
    <Card
      className={cn(
        "relative overflow-hidden p-0",
        accentStyles[featuredMoment.accent],
      )}
    >
      <div className="pointer-events-none absolute -right-12 -top-14 size-40 rounded-full bg-warning/20 blur-3xl" />
      <span className="pointer-events-none absolute right-8 top-5 text-[13px] opacity-60">✦</span>
      <span className="pointer-events-none absolute right-16 top-16 text-[9px] opacity-40">✦</span>
      <span className="pointer-events-none absolute right-5 top-24 text-[10px] opacity-50">✦</span>

      <div className="relative p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-warning">
            Team moment
          </p>
          <Badge variant="warning" size="sm">
            🎂 Birthday {days > 0 ? `in ${days}d` : "today"}
          </Badge>
        </div>

        <div className="mt-4 flex items-center gap-3.5">
          <div className="relative shrink-0">
            <EmployeeAvatar
              name={employee ? `${employee.firstName} ${employee.lastName}` : "Meera Nair"}
              size="2xl"
              ring
            />
            <span className="absolute -right-1.5 -top-1.5 grid size-7 place-items-center rounded-full border border-border/60 bg-card text-sm shadow-soft">
              🎂
            </span>
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-[18px] font-bold tracking-tight">
              {employee?.firstName} {employee?.lastName}
            </h3>
            <p className="truncate text-[11.5px] text-muted-foreground">
              {employee?.designation} · {employee?.department}
            </p>
            <p className="mt-1.5 text-[11px] font-semibold text-warning">
              {formatDateShort(featuredMoment.date)} · turning 31
            </p>
          </div>
        </div>

        <p className="mt-4 text-[12.5px] leading-relaxed text-muted-foreground">
          {featuredMoment.description}
        </p>

        <div className="mt-4 flex items-center gap-2">
          <Button
            size="sm"
            onClick={sendWishes}
            disabled={wished}
            className={cn(
              "flex-1 bg-warning text-warning-foreground shadow-sm hover:bg-warning/90",
              wished && "bg-success text-success-foreground hover:bg-success",
            )}
          >
            {wished ? (
              <>
                <Check className="size-3.5" />
                Wishes sent
              </>
            ) : (
              <>
                <Heart className="size-3.5" />
                Send birthday wishes
              </>
            )}
          </Button>
          <Button
            asChild
            variant="outline"
            size="icon-sm"
            className="shrink-0 rounded-xl bg-card/60"
          >
            <Link href="/connect" aria-label="View all team moments">
              <ArrowUpRight className="size-4" />
            </Link>
          </Button>
        </div>

        <div className="mt-4 space-y-1 border-t border-border/50 pt-3">
          {upcoming.map((moment) => (
            <Link
              key={moment.id}
              href="/connect"
              className="flex items-center gap-2.5 rounded-xl px-1 py-1.5 transition-colors hover:bg-card/50"
            >
              <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-card/80 text-[13px] shadow-sm">
                {moment.emoji}
              </span>
              <span className="min-w-0 flex-1 truncate text-[11px] font-semibold text-foreground/85">
                {moment.title}
              </span>
              <span className="shrink-0 text-[10px] font-medium text-muted-foreground">
                {formatDateShort(moment.date)}
              </span>
            </Link>
          ))}
        </div>
      </div>
    </Card>
  );
}
