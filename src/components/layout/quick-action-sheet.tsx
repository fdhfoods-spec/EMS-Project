"use client";

import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Check,
  Clock3,
  LogOut,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";

import { quickActions } from "@/lib/constants";
import { useAttendance } from "@/hooks/use-attendance";
import { formatQuickActionCheckInDescription } from "@/lib/workspace-identity";
import { cn, formatDurationFromSeconds, formatTime } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { StatusDot } from "@/components/ui/status-dot";

const secondaryActions = quickActions.filter(
  (action) => action.id !== "check-in" && action.id !== "announcement",
);

export function QuickActionSheet({
  open,
  onOpenChange,
  firstName,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  firstName?: string | null;
}) {
  const router = useRouter();
  const {
    state,
    elapsedSeconds,
    isCheckingIn,
    isCheckingOut,
    checkIn,
    checkOut,
  } = useAttendance();
  const isWorking = state.status === "working";

  const handlePrimary = async () => {
    try {
      if (isWorking) {
        await checkOut();
        onOpenChange(false);
        toast.success("Web check-out recorded", {
          description: "Your shift has been saved to your attendance log.",
        });
        router.refresh();
        return;
      }

      await checkIn();
      onOpenChange(false);
      toast.success("Web check-in recorded", {
        description: formatQuickActionCheckInDescription(firstName),
      });
      router.refresh();
    } catch (error) {
      toast.error(isWorking ? "Check-out failed" : "Check-in failed", {
        description:
          error instanceof Error ? error.message : "Please try again.",
      });
    }
  };

  const handleAction = (action: (typeof quickActions)[number]) => {
    if (action.href) {
      onOpenChange(false);
      router.push(action.href);
      return;
    }

    onOpenChange(false);
    toast("Coming soon", {
      description: `${action.label} lands in the next phase of Orbit.`,
    });
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        hideClose
        className="pb-[calc(env(safe-area-inset-bottom)+1.25rem)]"
      >
        <SheetHeader className="pb-3">
          <SheetTitle className="flex items-center gap-2">
            <span className="grid size-8 place-items-center rounded-xl bg-primary-soft text-primary">
              <Sparkles className="size-4" />
            </span>
            Quick actions
          </SheetTitle>
          <SheetDescription>
            Everything that matters, two taps away.
          </SheetDescription>
        </SheetHeader>

        <div className="space-y-4 px-5 sm:px-6">
          <div className="relative overflow-hidden rounded-2xl border border-primary/15 bg-[linear-gradient(125deg,hsl(var(--primary)/0.13),hsl(var(--info)/0.07))] p-4">
            <div className="pointer-events-none absolute -right-8 -top-10 size-28 rounded-full bg-primary/15 blur-2xl" />
            <div className="relative flex items-start justify-between gap-3">
              <div>
                <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
                  <StatusDot tone={isWorking ? "success" : "muted"} pulse={isWorking} />
                  {isWorking ? "On the clock" : "Ready when you are"}
                </p>
                <p className="mt-1.5 text-[15px] font-bold tracking-tight">
                  {isWorking ? "You're working" : "Start your day"}
                </p>
                <p className="mt-0.5 text-[12px] text-muted-foreground">
                  {isWorking && state.checkInAt
                    ? `Checked in at ${formatTime(state.checkInAt)} · Web check-in`
                    : "Web check-in · server-timestamped"}
                </p>
              </div>
              {isWorking ? (
                <div className="text-right">
                  <p className="number-tabular text-[19px] font-bold tracking-tight">
                    {formatDurationFromSeconds(elapsedSeconds)}
                  </p>
                  <p className="text-[10px] font-medium text-muted-foreground">
                    worked today
                  </p>
                </div>
              ) : null}
            </div>
            <Button
              onClick={() => void handlePrimary()}
              loading={isWorking ? isCheckingOut : isCheckingIn}
              disabled={isCheckingIn || isCheckingOut}
              variant={isWorking ? "outline" : "gradient"}
              className={cn(
                "relative mt-3.5 w-full",
                isWorking && "border-danger/25 text-danger hover:bg-danger-soft",
              )}
            >
              {isWorking ? (
                <>
                  <LogOut className="size-4" />
                  Web check-out
                </>
              ) : (
                <>
                  <Check className="size-4" />
                  Web check-in
                </>
              )}
            </Button>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {secondaryActions.map((action) => {
              const Icon = action.icon;
              return (
                <button
                  key={action.id}
                  type="button"
                  onClick={() => handleAction(action)}
                  className="group flex flex-col items-start gap-2 rounded-2xl border border-border/70 bg-card/60 p-3 text-left transition-all hover:border-primary/20 hover:bg-card hover:shadow-soft active:scale-[0.98]"
                >
                  <span className="grid size-9 place-items-center rounded-xl bg-secondary text-foreground/80 transition-colors group-hover:bg-primary-soft group-hover:text-primary">
                    <Icon className="size-[18px]" />
                  </span>
                  <span>
                    <span className="flex items-center gap-1 text-[12px] font-semibold leading-tight">
                      {action.label}
                      <ArrowUpRight className="size-3 text-muted-foreground/50 opacity-0 transition-opacity group-hover:opacity-100" />
                    </span>
                    <span className="mt-0.5 block text-[10.5px] text-muted-foreground">
                      {action.description}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              onOpenChange(false);
              router.push("/attendance");
            }}
            className="flex w-full items-center justify-center gap-2 rounded-xl py-2 text-[12px] font-semibold text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            <Clock3 className="size-3.5" />
            Open attendance center
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
