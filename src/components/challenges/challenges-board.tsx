"use client";

import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronUp,
  Crown,
  Flame,
  Heart,
  Lock,
  Medal,
  Minus,
  Sparkles,
  Star,
  Target,
  Trophy,
  Users,
  Zap,
} from "lucide-react";
import { toast } from "sonner";

import {
  challenges as seedChallenges,
  leaderboard,
} from "@/lib/mock-data/challenges";
import { achievements } from "@/lib/mock-data/achievements";
import {
  currentEmployee,
  getEmployeeById,
} from "@/lib/mock-data/employees";
import { workspaceStats } from "@/lib/mock-data/workspace";
import {
  cn,
  formatCountdown,
  percentage,
} from "@/lib/utils";
import type {
  AchievementIcon,
  Challenge,
  ChallengeCategory,
} from "@/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StatCard } from "@/components/shared/stat-card";
import { SectionHeading } from "@/components/shared/section-heading";
import { EmployeeAvatar } from "@/components/shared/employee-avatar";

const categoryVariant: Record<
  ChallengeCategory,
  "success" | "info" | "danger" | "warning"
> = {
  wellness: "success",
  learning: "info",
  teamwork: "danger",
  innovation: "warning",
};

const accentTone = {
  primary: {
    tile: "bg-primary-soft text-primary",
    glow: "bg-primary/15",
    bar: "bg-[linear-gradient(90deg,hsl(var(--primary)),hsl(258_88%_66%))]",
  },
  success: {
    tile: "bg-success-soft text-success",
    glow: "bg-success/15",
    bar: "bg-[linear-gradient(90deg,hsl(var(--success)),hsl(160_70%_48%))]",
  },
  warning: {
    tile: "bg-warning-soft text-warning",
    glow: "bg-warning/15",
    bar: "bg-[linear-gradient(90deg,hsl(var(--warning)),hsl(24_92%_56%))]",
  },
  info: {
    tile: "bg-info-soft text-info",
    glow: "bg-info/15",
    bar: "bg-[linear-gradient(90deg,hsl(var(--info)),hsl(199_88%_58%))]",
  },
} as const;

const achievementIcons: Record<AchievementIcon, typeof Star> = {
  star: Star,
  flame: Flame,
  trophy: Trophy,
  zap: Zap,
  heart: Heart,
  sparkles: Sparkles,
  target: Target,
  medal: Medal,
};

function ChallengeCard({
  challenge,
  onLogProgress,
}: {
  challenge: Challenge;
  onLogProgress: (id: string) => void;
}) {
  const percent = percentage(challenge.progress, challenge.goal);
  const complete = challenge.progress >= challenge.goal;
  const tone = accentTone[challenge.accent];
  const participants = leaderboard.slice(0, 3);

  return (
    <Card
      interactive
      className={cn(
        "relative overflow-hidden p-5",
        complete && "border-success/25 bg-success-soft/20",
      )}
    >
      <div
        className={cn(
          "pointer-events-none absolute -right-10 -top-12 size-36 rounded-full blur-3xl",
          tone.glow,
        )}
      />
      <div className="relative flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span
            className={cn(
              "grid size-11 place-items-center rounded-2xl text-[20px] shadow-sm",
              tone.tile,
            )}
          >
            {challenge.emoji}
          </span>
          <div>
            <Badge variant={categoryVariant[challenge.category]} size="sm">
              {challenge.category}
            </Badge>
            <p className="mt-1 text-[10px] font-medium text-muted-foreground">
              {challenge.participants} people in
            </p>
          </div>
        </div>
        <Badge variant="outline-muted" size="sm" className="shrink-0">
          <Sparkles className="size-2.5 text-warning" />+{challenge.rewardPoints} pts
        </Badge>
      </div>

      <h3 className="relative mt-3.5 text-[15px] font-bold tracking-tight">
        {challenge.title}
      </h3>
      <p className="relative mt-1 line-clamp-2 text-[12px] leading-relaxed text-muted-foreground">
        {challenge.description}
      </p>

      <div className="relative mt-4 flex items-center justify-between text-[10.5px]">
        <span className="font-semibold text-muted-foreground">
          {challenge.progress} / {challenge.goal} {challenge.unit}
        </span>
        <span className={cn("font-bold", complete ? "text-success" : "text-foreground/80")}>
          {percent}%
        </span>
      </div>
      <div className="relative mt-1.5 h-2 overflow-hidden rounded-full bg-secondary">
        <div
          className={cn("h-full rounded-full transition-[width] duration-700", tone.bar)}
          style={{ width: `${percent}%` }}
        />
      </div>

      <div className="relative mt-4 flex items-center justify-between gap-2 border-t border-border/50 pt-3">
        <div className="flex items-center gap-2">
          <div className="flex -space-x-1.5">
            {participants.map((entry) => {
              const employee = getEmployeeById(entry.employeeId);
              if (!employee) return null;
              return (
                <EmployeeAvatar
                  key={entry.employeeId}
                  name={`${employee.firstName} ${employee.lastName}`}
                  size="xs"
                  className="ring-2 ring-card"
                />
              );
            })}
          </div>
          <span className="text-[10px] text-muted-foreground">
            {formatCountdown(challenge.endsAt)}
          </span>
        </div>
        <Button
          variant={complete ? "soft" : "outline"}
          size="sm"
          className="h-8 shrink-0 text-[11px]"
          disabled={complete}
          onClick={() => onLogProgress(challenge.id)}
        >
          {complete ? (
            <>
              <Check className="size-3.5 text-success" />
              Completed
            </>
          ) : (
            "Log progress"
          )}
        </Button>
      </div>
    </Card>
  );
}

export function ChallengesBoard() {
  const [items, setItems] = useState(seedChallenges);
  const [filter, setFilter] = useState("in-progress");

  const logProgress = (id: string) => {
    setItems((previous) =>
      previous.map((challenge) => {
        if (challenge.id !== id) return challenge;
        const nextProgress = Math.min(challenge.goal, challenge.progress + 1);
        if (nextProgress === challenge.goal) {
          toast.success(`Challenge complete: ${challenge.title}`, {
            description: `+${challenge.rewardPoints} points added to your profile.`,
          });
        } else {
          toast.success("Progress logged", {
            description: `${nextProgress} of ${challenge.goal} ${challenge.unit} · ${
              challenge.goal - nextProgress
            } to go.`,
          });
        }
        return { ...challenge, progress: nextProgress };
      }),
    );
  };

  const visible = useMemo(() => {
    return items.filter((challenge) => {
      const complete = challenge.progress >= challenge.goal;
      if (filter === "completed") return complete;
      if (filter === "in-progress") return !complete;
      return true;
    });
  }, [items, filter]);

  const activeCount = items.filter(
    (challenge) => challenge.progress < challenge.goal,
  ).length;

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard
          icon={<Star className="size-4" />}
          label="Achievement points"
          value={workspaceStats.achievementPoints.toLocaleString()}
          description={`Level ${workspaceStats.level} · ${workspaceStats.levelLabel}`}
        />
        <StatCard
          icon={<Trophy className="size-4" />}
          label="Team rank"
          value="#2"
          description="Up one place this week"
          tone="warning"
          trailing={
            <Badge variant="success" size="sm">
              <ChevronUp className="size-2.5" />+1
            </Badge>
          }
        />
        <StatCard
          icon={<Target className="size-4" />}
          label="Active challenges"
          value={activeCount}
          description="Keep the momentum"
          tone="info"
        />
        <StatCard
          icon={<Flame className="size-4" />}
          label="Streak"
          value={`${workspaceStats.attendanceStreak} days`}
          description="Checking in on time"
          tone="danger"
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] xl:gap-5">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SectionHeading
              title="This week's challenges"
              description="Small actions. Real momentum."
            />
            <Tabs value={filter} onValueChange={setFilter}>
              <TabsList className="h-9">
                <TabsTrigger value="in-progress" className="text-[11px]">
                  In progress
                </TabsTrigger>
                <TabsTrigger value="completed" className="text-[11px]">
                  Completed
                </TabsTrigger>
                <TabsTrigger value="all" className="text-[11px]">
                  All
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>

          <div className="grid gap-3 sm:gap-4 md:grid-cols-2">
            {visible.map((challenge) => (
              <ChallengeCard
                key={challenge.id}
                challenge={challenge}
                onLogProgress={logProgress}
              />
            ))}
            {visible.length === 0 ? (
              <Card className="col-span-full flex flex-col items-center justify-center p-10 text-center">
                <span className="grid size-12 place-items-center rounded-2xl bg-success-soft text-success">
                  <Check className="size-5" />
                </span>
                <p className="mt-3 text-sm font-semibold">All caught up</p>
                <p className="mt-1 text-[12px] text-muted-foreground">
                  You&apos;ve completed every active challenge. New ones land Monday.
                </p>
              </Card>
            ) : null}
          </div>
        </div>

        <Card className="h-fit overflow-hidden">
          <div className="flex items-center justify-between border-b border-border/60 px-5 py-4">
            <div>
              <h2 className="text-[15px] font-semibold tracking-tight">
                Team leaderboard
              </h2>
              <p className="text-[11.5px] text-muted-foreground">
                This week&apos;s point earners
              </p>
            </div>
            <Badge variant="soft" size="sm">
              Weekly
            </Badge>
          </div>
          <div className="space-y-0.5 p-2">
            {leaderboard.map((entry) => {
              const employee = getEmployeeById(entry.employeeId);
              if (!employee) return null;
              const isMe = employee.id === currentEmployee.id;
              return (
                <div
                  key={entry.employeeId}
                  className={cn(
                    "flex items-center gap-2.5 rounded-2xl px-2.5 py-2.5 transition-colors",
                    isMe ? "bg-primary-soft/70 ring-1 ring-primary/10" : "hover:bg-secondary/60",
                  )}
                >
                  <span
                    className={cn(
                      "grid size-6 shrink-0 place-items-center rounded-lg text-[10px] font-bold",
                      entry.rank === 1
                        ? "bg-warning-soft text-warning"
                        : entry.rank === 2
                          ? "bg-secondary text-foreground/70"
                          : entry.rank === 3
                            ? "bg-danger-soft text-danger"
                            : "text-muted-foreground",
                    )}
                  >
                    {entry.rank === 1 ? <Crown className="size-3.5" /> : entry.rank}
                  </span>
                  <EmployeeAvatar
                    name={`${employee.firstName} ${employee.lastName}`}
                    status={employee.status}
                    size="sm"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12px] font-semibold">
                      {employee.firstName} {employee.lastName}
                      {isMe ? (
                        <span className="ml-1.5 rounded bg-primary/10 px-1 py-0.5 text-[8px] font-bold uppercase tracking-wider text-primary">
                          You
                        </span>
                      ) : null}
                    </p>
                    <p className="truncate text-[10px] text-muted-foreground">
                      {employee.department}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="number-tabular text-[12px] font-bold">
                      {entry.points.toLocaleString()}
                    </p>
                    <p className="flex items-center justify-end gap-0.5 text-[9px] font-medium text-muted-foreground">
                      {entry.change === "up" ? (
                        <>
                          <ChevronUp className="size-2.5 text-success" />
                          up
                        </>
                      ) : entry.change === "down" ? (
                        <>
                          <ChevronDown className="size-2.5 text-danger" />
                          down
                        </>
                      ) : (
                        <>
                          <Minus className="size-2.5" />
                          same
                        </>
                      )}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="border-t border-border/60 p-3">
            <Button asChild variant="outline" size="sm" className="w-full text-[11.5px]">
              <a href="#achievements">
                <Users className="size-3.5" />
                See full leaderboard
                <ArrowUpRight className="size-3.5" />
              </a>
            </Button>
          </div>
        </Card>
      </div>

      <section id="achievements" className="space-y-4">
        <SectionHeading
          title="Achievements"
          description="Milestones worth celebrating"
          action={
            <Badge variant="secondary" size="sm">
              {achievements.filter((achievement) => achievement.unlockedAt).length} /{" "}
              {achievements.length} unlocked
            </Badge>
          }
        />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
          {achievements.map((achievement) => {
            const Icon = achievementIcons[achievement.icon];
            const unlocked = Boolean(achievement.unlockedAt);
            return (
              <Card
                key={achievement.id}
                interactive
                className={cn(
                  "relative overflow-hidden p-4 text-center",
                  !unlocked && "opacity-70",
                )}
              >
                {achievement.isNew && unlocked ? (
                  <Badge
                    variant="gradient"
                    size="sm"
                    className="absolute right-2 top-2 px-1.5 text-[8px]"
                  >
                    New
                  </Badge>
                ) : null}
                <div
                  className={cn(
                    "mx-auto grid size-12 place-items-center rounded-2xl",
                    unlocked
                      ? "bg-[linear-gradient(140deg,hsl(var(--primary)/0.18),hsl(var(--warning)/0.16))] text-primary"
                      : "bg-secondary text-muted-foreground/50",
                  )}
                >
                  {unlocked ? <Icon className="size-5" /> : <Lock className="size-4" />}
                </div>
                <p className="mt-3 text-[12px] font-bold">{achievement.title}</p>
                <p className="mt-1 line-clamp-2 text-[10px] leading-snug text-muted-foreground">
                  {achievement.description}
                </p>
                <p className="mt-2 text-[10px] font-semibold text-primary/80">
                  +{achievement.points} pts
                </p>
              </Card>
            );
          })}
        </div>
      </section>
    </div>
  );
}
