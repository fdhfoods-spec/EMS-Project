import Link from "next/link";
import {
  ArrowUpRight,
  Flame,
  Star,
  Target,
  TrendingUp,
  Users,
} from "lucide-react";

import { workspaceStats, weekStreak } from "@/lib/mock-data/workspace";
import { weeklyChallenge } from "@/lib/mock-data/challenges";
import { employees } from "@/lib/mock-data/employees";
import { cn, formatCountdown } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { ProgressRing } from "@/components/shared/progress-ring";
import { EmployeeAvatar } from "@/components/shared/employee-avatar";

function CardHeading({
  icon,
  tone,
}: {
  icon: React.ReactNode;
  tone: string;
}) {
  return (
    <div className="flex items-center justify-between">
      <span className={cn("grid size-9 place-items-center rounded-2xl", tone)}>
        {icon}
      </span>
      <ArrowUpRight className="size-4 text-muted-foreground/35 transition-all duration-300 group-hover/card:-translate-y-0.5 group-hover/card:translate-x-0.5 group-hover/card:text-primary" />
    </div>
  );
}

export function ExperienceCards() {
  const levelProgress = Math.round(
    (workspaceStats.achievementPoints / workspaceStats.nextLevelPoints) * 100,
  );
  const challengePercent = workspaceStats.challengeProgress;
  const online = employees
    .filter((employee) => employee.status === "online")
    .slice(0, 4);

  return (
    <section
      aria-label="Your experience stats"
      className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4"
    >
      <Link href="/attendance" className="group/card block rounded-3xl">
        <Card
          interactive
          className="relative h-full overflow-hidden p-4 sm:p-5"
        >
          <div className="pointer-events-none absolute -right-8 -top-10 size-28 rounded-full bg-warning/15 blur-2xl transition-transform duration-500 group-hover/card:scale-125" />
          <CardHeading
            icon={<Flame className="size-[18px]" />}
            tone="bg-warning-soft text-warning"
          />
          <p className="mt-4 text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
            Attendance streak
          </p>
          <div className="mt-0.5 flex items-baseline gap-1.5">
            <span className="number-tabular text-[27px] font-bold leading-none tracking-[-0.03em]">
              {workspaceStats.attendanceStreak}
            </span>
            <span className="text-[12px] font-medium text-muted-foreground">
              days
            </span>
            <Badge variant="warning" size="sm" className="ml-auto">
              <TrendingUp className="size-2.5" />
              Best
            </Badge>
          </div>
          <div className="mt-3.5 flex items-center gap-1">
            {weekStreak.map((day, index) => (
              <span
                key={`${day.label}-${index}`}
                className={cn(
                  "grid size-5 place-items-center rounded-md text-[9px] font-bold",
                  day.done
                    ? "bg-warning/15 text-warning"
                    : "bg-secondary text-muted-foreground/50",
                )}
              >
                {day.label}
              </span>
            ))}
          </div>
          <p className="mt-2.5 hidden text-[10.5px] text-muted-foreground sm:block">
            18-day personal best
          </p>
        </Card>
      </Link>

      <Link href="/challenges" className="group/card block rounded-3xl">
        <Card interactive className="relative h-full overflow-hidden p-4 sm:p-5">
          <div className="pointer-events-none absolute -right-8 -top-10 size-28 rounded-full bg-primary/15 blur-2xl transition-transform duration-500 group-hover/card:scale-125" />
          <CardHeading
            icon={<Star className="size-[18px]" />}
            tone="bg-primary-soft text-primary"
          />
          <p className="mt-4 text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
            Achievement points
          </p>
          <div className="mt-0.5 flex items-baseline gap-1.5">
            <span className="number-tabular text-[27px] font-bold leading-none tracking-[-0.03em]">
              {workspaceStats.achievementPoints.toLocaleString()}
            </span>
            <span className="text-[12px] font-medium text-muted-foreground">pts</span>
            <span className="ml-auto rounded-full bg-success-soft px-1.5 py-0.5 text-[9px] font-bold text-success">
              +{workspaceStats.pointsThisWeek}
            </span>
          </div>
          <Progress value={levelProgress} className="mt-4 h-1.5" />
          <div className="mt-2 flex items-center justify-between gap-2">
            <p className="truncate text-[10.5px] text-muted-foreground">
              Lv {workspaceStats.level} · {workspaceStats.levelLabel}
            </p>
            <p className="shrink-0 text-[9.5px] font-medium text-muted-foreground/70">
              {levelProgress}%
            </p>
          </div>
        </Card>
      </Link>

      <Link href="/team" className="group/card block rounded-3xl">
        <Card interactive className="relative h-full overflow-hidden p-4 sm:p-5">
          <div className="pointer-events-none absolute -right-8 -top-10 size-28 rounded-full bg-info/15 blur-2xl transition-transform duration-500 group-hover/card:scale-125" />
          <CardHeading
            icon={<Users className="size-[18px]" />}
            tone="bg-info-soft text-info"
          />
          <p className="mt-4 text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
            Team activity
          </p>
          <div className="mt-0.5 flex items-baseline gap-1.5">
            <span className="number-tabular text-[27px] font-bold leading-none tracking-[-0.03em]">
              {workspaceStats.onlineTeammates}
            </span>
            <span className="text-[12px] font-medium text-muted-foreground">
              online
            </span>
            <Badge variant="success" size="sm" className="ml-auto">
              Live
            </Badge>
          </div>
          <div className="mt-3.5 flex items-center">
            <div className="flex -space-x-2">
              {online.map((employee) => (
                <EmployeeAvatar
                  key={employee.id}
                  name={`${employee.firstName} ${employee.lastName}`}
                  status={employee.status}
                  size="sm"
                  className="ring-2 ring-card"
                />
              ))}
            </div>
            <span className="ml-1.5 grid size-8 place-items-center rounded-full border border-border/70 bg-secondary text-[10px] font-bold text-muted-foreground">
              +{workspaceStats.onlineTeammates - online.length}
            </span>
          </div>
          <p className="mt-2.5 hidden text-[10.5px] text-muted-foreground sm:block">
            of {workspaceStats.totalTeammates} teammates
          </p>
        </Card>
      </Link>

      <Link href="/challenges" className="group/card block rounded-3xl">
        <Card interactive className="relative h-full overflow-hidden p-4 sm:p-5">
          <div className="pointer-events-none absolute -right-8 -top-10 size-28 rounded-full bg-success/15 blur-2xl transition-transform duration-500 group-hover/card:scale-125" />
          <div className="flex items-center justify-between">
            <span className="grid size-9 place-items-center rounded-2xl bg-success-soft text-success">
              <Target className="size-[18px]" />
            </span>
            <ProgressRing value={challengePercent} size={34} strokeWidth={4}>
              <span className="text-[8.5px] font-bold">{challengePercent}%</span>
            </ProgressRing>
          </div>
          <p className="mt-4 text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
            Weekly challenge
          </p>
          <div className="mt-0.5 flex items-baseline gap-1.5">
            <span className="number-tabular text-[27px] font-bold leading-none tracking-[-0.03em]">
              {weeklyChallenge.progress}
            </span>
            <span className="text-[12px] font-medium text-muted-foreground">
              / {weeklyChallenge.goal} {weeklyChallenge.unit}
            </span>
            <ArrowUpRight className="ml-auto size-3.5 text-muted-foreground/35 transition-transform group-hover/card:-translate-y-0.5 group-hover/card:translate-x-0.5" />
          </div>
          <div className="mt-3.5 flex gap-1">
            {Array.from({ length: weeklyChallenge.goal }).map((_, index) => (
              <span
                key={index}
                className={cn(
                  "h-1.5 flex-1 rounded-full transition-colors",
                  index < weeklyChallenge.progress
                    ? "bg-[linear-gradient(90deg,hsl(var(--success)),hsl(160_70%_45%))]"
                    : "bg-secondary",
                )}
              />
            ))}
          </div>
          <p className="mt-2.5 hidden text-[10.5px] text-muted-foreground sm:block">
            {formatCountdown(weeklyChallenge.endsAt)}
          </p>
        </Card>
      </Link>
    </section>
  );
}
