import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Clock3,
  Sparkles,
  Users,
} from "lucide-react";

import { weeklyChallenge } from "@/lib/mock-data/challenges";
import { employees } from "@/lib/mock-data/employees";
import { cn, formatCountdown, percentage } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ProgressRing } from "@/components/shared/progress-ring";
import { EmployeeAvatar } from "@/components/shared/employee-avatar";

export function WeeklyChallengeCard() {
  const percent = percentage(weeklyChallenge.progress, weeklyChallenge.goal);
  const participants = employees.slice(0, 3);

  return (
    <Card className="group/card relative overflow-hidden border-primary/15 bg-[linear-gradient(135deg,hsl(var(--primary)/0.09),hsl(var(--card))_42%,hsl(var(--info)/0.06))] p-0">
      <div className="pointer-events-none absolute -right-10 -top-16 size-48 rounded-full bg-primary/15 blur-3xl transition-transform duration-700 group-hover/card:scale-110" />
      <div className="dot-grid pointer-events-none absolute inset-0 opacity-[0.14] [mask-image:radial-gradient(circle_at_80%_20%,black,transparent_60%)]" />

      <div className="relative p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl border border-border/60 bg-card/80 text-[20px] shadow-soft">
              {weeklyChallenge.emoji}
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-primary">
                Weekly challenge
              </p>
              <h2 className="truncate text-[17px] font-bold tracking-tight sm:text-lg">
                {weeklyChallenge.title}
              </h2>
            </div>
          </div>
          <Badge
            variant="gradient"
            size="lg"
            className="shrink-0 bg-none bg-card text-primary shadow-soft ring-1 ring-primary/15"
          >
            <Sparkles className="size-3 text-warning" />+{weeklyChallenge.rewardPoints} pts
          </Badge>
        </div>

        <p className="mt-3 max-w-lg text-[12.5px] leading-relaxed text-muted-foreground">
          {weeklyChallenge.description}
        </p>

        <div className="mt-5 flex items-center gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex items-end justify-between gap-2">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                Your progress
              </p>
              <p className="text-[10.5px] font-medium text-muted-foreground">
                {percent}% complete
              </p>
            </div>
            <div className="mt-2 flex items-baseline gap-1.5">
              <span className="number-tabular text-[26px] font-bold leading-none tracking-[-0.03em]">
                {weeklyChallenge.progress}
              </span>
              <span className="text-[13px] font-medium text-muted-foreground">
                of {weeklyChallenge.goal} {weeklyChallenge.unit}
              </span>
            </div>
            <div className="mt-3.5 flex gap-1.5">
              {Array.from({ length: weeklyChallenge.goal }).map((_, index) => (
                <span
                  key={index}
                  className={cn(
                    "h-2.5 flex-1 rounded-full transition-all duration-500",
                    index < weeklyChallenge.progress
                      ? "bg-[linear-gradient(90deg,hsl(var(--primary)),hsl(258_88%_66%))] shadow-[0_0_12px_hsl(var(--primary)/0.3)]"
                      : "bg-secondary",
                  )}
                />
              ))}
            </div>
          </div>
          <ProgressRing
            value={percent}
            size={72}
            strokeWidth={7}
            className="hidden shrink-0 sm:inline-flex"
          >
            <span className="number-tabular text-[15px] font-bold">{percent}%</span>
            <span className="text-[8px] font-semibold uppercase tracking-wider text-muted-foreground">
              done
            </span>
          </ProgressRing>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border/55 pt-4">
          <div className="flex items-center gap-2">
            <div className="flex -space-x-2">
              {participants.map((employee) => (
                <EmployeeAvatar
                  key={employee.id}
                  name={`${employee.firstName} ${employee.lastName}`}
                  size="xs"
                  className="ring-2 ring-card"
                />
              ))}
            </div>
            <span className="text-[10.5px] font-medium text-muted-foreground">
              {weeklyChallenge.participants} joined
            </span>
            <span className="mx-1 hidden h-3 w-px bg-border sm:block" />
            <span className="hidden items-center gap-1 text-[10.5px] font-medium text-muted-foreground sm:flex">
              <Clock3 className="size-3" />
              {formatCountdown(weeklyChallenge.endsAt)}
            </span>
          </div>
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <Button asChild variant="gradient" size="sm" className="flex-1 sm:flex-none">
              <Link href="/challenges">
                Continue challenge
                <ArrowRight className="size-3.5" />
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              size="icon-sm"
              className="shrink-0 rounded-xl bg-card/60"
            >
              <Link href="/challenges" aria-label="View all challenges">
                <ArrowUpRight className="size-4" />
              </Link>
            </Button>
          </div>
        </div>

        <p className="mt-2.5 flex items-center gap-1.5 text-[10px] text-muted-foreground/70 sm:hidden">
          <Users className="size-3" />
          {formatCountdown(weeklyChallenge.endsAt)}
        </p>
      </div>
    </Card>
  );
}
