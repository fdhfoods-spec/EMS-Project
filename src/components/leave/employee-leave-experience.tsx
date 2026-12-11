"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CalendarClock,
  CalendarDays,
  CalendarX2,
  CheckCircle2,
  Clock3,
  Info,
  Loader2,
  RefreshCw,
  Send,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";

import {
  cancelPendingLeaveRequest,
  evaluateLeaveFormPreview,
  fetchMyLeave,
  submitLeaveRequest,
  type ClientLeaveBalance,
  type ClientLeaveRequest,
  type ClientMyLeaveResponse,
} from "@/lib/leave-client";
import {
  formatHalfDayPeriodLabel,
  formatLeaveDaysLabel,
  getOrgCurrentDate,
  getOrgCurrentYear,
  type HalfDayPeriod,
  type LeaveDurationType,
  type LeaveRequestStatus,
} from "@/lib/leave-utils";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn, formatDateShort } from "@/lib/utils";

const STATUS_META: Record<
  LeaveRequestStatus,
  {
    label: string;
    variant: "warning" | "success" | "danger" | "outline-muted";
  }
> = {
  pending: { label: "Pending", variant: "warning" },
  approved: { label: "Approved", variant: "success" },
  rejected: { label: "Rejected", variant: "danger" },
  cancelled: { label: "Cancelled", variant: "outline-muted" },
};

function formatDateRange(startDate: string, endDate: string): string {
  const start = formatDateShort(`${startDate}T00:00:00Z`);
  if (startDate === endDate) return `${start}, ${startDate.slice(0, 4)}`;
  const end = formatDateShort(`${endDate}T00:00:00Z`);
  return `${start} – ${end}, ${endDate.slice(0, 4)}`;
}

function BalanceCard({ balance }: { balance: ClientLeaveBalance }) {
  return (
    <Card className="overflow-hidden">
      <CardContent className="p-4 sm:p-5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-[13.5px] font-semibold text-foreground">
              {balance.leaveTypeName}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {balance.isPaid ? "Paid leave" : "Unpaid leave"}
              {balance.allowHalfDay ? " · Half-day allowed" : " · Full-day only"}
            </p>
          </div>
          <Badge
            variant={balance.isPaid ? "soft" : "outline-muted"}
            size="sm"
          >
            {balance.requiresBalance
              ? `${balance.remainingDays} left`
              : "No cap"}
          </Badge>
        </div>

        {balance.requiresBalance ? (
          <div className="mt-4 space-y-2.5">
            <div className="grid grid-cols-2 gap-2 rounded-2xl bg-secondary/40 p-2.5 text-[11px] sm:grid-cols-4">
              <div>
                <p className="text-[9.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Entitlement
                </p>
                <p className="mt-0.5 font-bold text-foreground">
                  {balance.totalEntitledDays}
                </p>
              </div>
              <div>
                <p className="text-[9.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Allocated
                </p>
                <p className="mt-0.5 font-bold text-foreground">
                  {balance.allocatedDays}
                  {balance.carriedForwardDays > 0
                    ? ` (+${balance.carriedForwardDays})`
                    : ""}
                </p>
              </div>
              <div>
                <p className="text-[9.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Used
                </p>
                <p className="mt-0.5 font-bold text-foreground">
                  {balance.usedDays}
                </p>
              </div>
              <div>
                <p className="text-[9.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Pending
                </p>
                <p className="mt-0.5 font-bold text-warning">
                  {balance.pendingDays}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px]">
              <span className="text-muted-foreground">
                Available to request
              </span>
              <span
                className={cn(
                  "font-semibold",
                  balance.availableDays > 0
                    ? "text-success"
                    : "text-muted-foreground",
                )}
              >
                {formatLeaveDaysLabel(Math.max(0, balance.availableDays))}
              </span>
            </div>

            {!balance.hasExplicitAllocation ? (
              <p className="text-[10.5px] text-muted-foreground">
                Not yet allocated by HR for {balance.year}.
              </p>
            ) : null}
          </div>
        ) : (
          <div className="mt-4 rounded-2xl bg-secondary/35 p-3 text-[11.5px] text-muted-foreground">
            Does not draw from a paid balance.{" "}
            {balance.pendingDays > 0 ? (
              <span className="font-semibold text-foreground">
                {formatLeaveDaysLabel(balance.pendingDays)} currently pending.
              </span>
            ) : (
              "Subject to admin approval."
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function EmployeeLeaveExperience() {
  const currentOrgYear = useMemo(() => getOrgCurrentYear(), []);
  const todayOrgDate = useMemo(() => getOrgCurrentDate(), []);

  const [selectedYear, setSelectedYear] = useState<number>(currentOrgYear);
  const [data, setData] = useState<ClientMyLeaveResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Request Leave form state
  const [leaveTypeId, setLeaveTypeId] = useState("");
  const [durationType, setDurationType] =
    useState<LeaveDurationType>("full_day");
  const [halfDayPeriod, setHalfDayPeriod] =
    useState<HalfDayPeriod>("first_half");
  const [startDate, setStartDate] = useState(todayOrgDate);
  const [endDate, setEndDate] = useState(todayOrgDate);
  const [reason, setReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Cancel confirmation dialog state
  const [cancelTarget, setCancelTarget] = useState<ClientLeaveRequest | null>(
    null,
  );
  const [isCancelling, setIsCancelling] = useState(false);

  const loadLeaveData = useCallback(
    async (year: number, background = false) => {
      if (background) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setError(null);

      try {
        const result = await fetchMyLeave(year);
        setData(result);
        setLeaveTypeId((prev) => {
          if (prev && result.leaveTypes.some((type) => type.id === prev)) {
            return prev;
          }
          return result.leaveTypes[0]?.id ?? "";
        });
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Unable to load leave records.",
        );
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [],
  );

  useEffect(() => {
    void loadLeaveData(selectedYear, false);
  }, [selectedYear, loadLeaveData]);

  const selectedLeaveType = useMemo(
    () => data?.leaveTypes.find((type) => type.id === leaveTypeId) ?? null,
    [data?.leaveTypes, leaveTypeId],
  );

  const selectedBalance = useMemo(
    () =>
      data?.balances.find((balance) => balance.leaveTypeId === leaveTypeId) ??
      null,
    [data?.balances, leaveTypeId],
  );

  // If the user switches to a leave type that disallows half-day, fall back to full_day.
  useEffect(() => {
    if (selectedLeaveType && !selectedLeaveType.allowHalfDay) {
      setDurationType("full_day");
    }
  }, [selectedLeaveType]);

  const preview = useMemo(
    () =>
      evaluateLeaveFormPreview({
        leaveTypeId,
        startDate,
        endDate: durationType === "half_day" ? startDate : endDate,
        durationType,
        halfDayPeriod: durationType === "half_day" ? halfDayPeriod : null,
        allowHalfDay: selectedLeaveType?.allowHalfDay,
      }),
    [
      leaveTypeId,
      startDate,
      endDate,
      durationType,
      halfDayPeriod,
      selectedLeaveType?.allowHalfDay,
    ],
  );

  const balanceWarning = useMemo(() => {
    if (!preview.valid || preview.totalDays === null || !selectedBalance) {
      return null;
    }
    if (!selectedBalance.requiresBalance) return null;
    if (preview.totalDays > selectedBalance.availableDays) {
      return `Requested ${formatLeaveDaysLabel(preview.totalDays)} exceeds your available ${selectedBalance.leaveTypeName} balance (${formatLeaveDaysLabel(Math.max(0, selectedBalance.availableDays))}).`;
    }
    return null;
  }, [preview.valid, preview.totalDays, selectedBalance]);

  const handleDurationChange = (next: LeaveDurationType) => {
    setDurationType(next);
    setFormError(null);
    if (next === "half_day") {
      setEndDate(startDate);
    }
  };

  const handleStartDateChange = (value: string) => {
    setStartDate(value);
    setFormError(null);
    if (durationType === "half_day" || !endDate || endDate < value) {
      setEndDate(value);
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    if (!preview.valid) {
      setFormError(preview.error ?? "Please check your leave request details.");
      return;
    }

    setIsSubmitting(true);
    try {
      const effectiveEndDate =
        durationType === "half_day" ? startDate : endDate;
      const created = await submitLeaveRequest({
        leaveTypeId,
        startDate,
        endDate: effectiveEndDate,
        durationType,
        halfDayPeriod: durationType === "half_day" ? halfDayPeriod : null,
        reason,
      });

      toast.success("Leave request submitted", {
        description: `${created.leaveTypeName} (${formatLeaveDaysLabel(created.totalDays)}) is now pending approval.`,
      });
      setReason("");
      await loadLeaveData(selectedYear, true);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Unable to submit leave request.";
      setFormError(message);
      toast.error("Could not submit leave request", {
        description: message,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setIsCancelling(true);
    try {
      await cancelPendingLeaveRequest(cancelTarget.id);
      toast.success("Leave request cancelled", {
        description: `${cancelTarget.leaveTypeName} for ${formatDateRange(cancelTarget.startDate, cancelTarget.endDate)} has been cancelled.`,
      });
      setCancelTarget(null);
      await loadLeaveData(selectedYear, true);
    } catch (err) {
      toast.error("Could not cancel request", {
        description:
          err instanceof Error ? err.message : "Please try again.",
      });
    } finally {
      setIsCancelling(false);
    }
  };

  if (isLoading && !data) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center gap-2.5 py-14 text-[13px] text-muted-foreground">
          <Loader2 className="size-4 animate-spin text-primary" />
          Loading your leave balances and requests…
        </CardContent>
      </Card>
    );
  }

  if (error && !data) {
    return (
      <Card>
        <CardContent className="flex flex-col items-start gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-destructive/10 text-destructive">
              <AlertCircle className="size-5" />
            </span>
            <div>
              <p className="text-sm font-semibold">
                Leave records unavailable
              </p>
              <p className="mt-0.5 text-[12.5px] text-muted-foreground">
                {error}
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadLeaveData(selectedYear, false)}
          >
            <RefreshCw className="size-3.5" />
            Try again
          </Button>
        </CardContent>
      </Card>
    );
  }

  const yearOptions = [
    currentOrgYear - 1,
    currentOrgYear,
    currentOrgYear + 1,
  ];
  const balances = data?.balances ?? [];
  const leaveTypes = data?.leaveTypes ?? [];
  const requests = data?.requests ?? [];

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Year selector & toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-[12px] text-muted-foreground">
          <CalendarDays className="size-4 text-primary" />
          <span>
            Showing <strong className="text-foreground">{selectedYear}</strong>{" "}
            balances · Working week Mon–Sat ({data?.orgTimezone ?? "Asia/Kolkata"})
          </span>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl border border-border/70 bg-card/70 p-0.5">
            {yearOptions.map((year) => (
              <button
                key={year}
                type="button"
                onClick={() => setSelectedYear(year)}
                className={cn(
                  "rounded-lg px-2.5 py-1 text-[11.5px] font-semibold transition-colors",
                  selectedYear === year
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {year}
              </button>
            ))}
          </div>
          <Button
            variant="outline"
            size="sm"
            disabled={isRefreshing}
            onClick={() => void loadLeaveData(selectedYear, true)}
          >
            <RefreshCw
              className={cn("size-3.5", isRefreshing && "animate-spin")}
            />
            Refresh
          </Button>
        </div>
      </div>

      {error ? (
        <div className="flex items-center gap-2.5 rounded-2xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-[12.5px] text-destructive">
          <AlertCircle className="size-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      {/* Leave balances */}
      <section aria-label="Leave balances">
        {balances.length === 0 ? (
          <EmptyState
            icon={CalendarX2}
            title="No active leave types configured"
            description="Ask your HR administrator to configure active leave types and annual allocations."
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4 sm:gap-4">
            {balances.map((balance) => (
              <BalanceCard key={balance.leaveTypeId} balance={balance} />
            ))}
          </div>
        )}
      </section>

      {/* Main grid: Request Leave form + Request History */}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
        {/* Request Leave form */}
        <Card className="h-fit">
          <CardHeader className="pb-3">
            <h2 className="text-[15px] font-semibold tracking-tight sm:text-base">
              Request leave
            </h2>
            <p className="text-[12px] text-muted-foreground">
              Submit a full-day or half-day request for admin review.
            </p>
          </CardHeader>
          <CardContent>
            {leaveTypes.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border/70 bg-secondary/20 px-4 py-6 text-center text-[12px] text-muted-foreground">
                No active leave types are available to request right now.
              </p>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="leave-type">Leave type</Label>
                  <select
                    id="leave-type"
                    value={leaveTypeId}
                    onChange={(event) => {
                      setLeaveTypeId(event.target.value);
                      setFormError(null);
                    }}
                    className="flex h-10 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {leaveTypes.map((type) => (
                      <option key={type.id} value={type.id}>
                        {type.name}
                        {type.isPaid ? "" : " (Unpaid)"}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Duration toggle */}
                <div className="space-y-1.5">
                  <Label>Duration</Label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleDurationChange("full_day")}
                      className={cn(
                        "rounded-xl border px-3 py-2 text-[12.5px] font-semibold transition-all",
                        durationType === "full_day"
                          ? "border-primary bg-primary-soft text-primary"
                          : "border-border/70 bg-card text-muted-foreground hover:bg-secondary/60 hover:text-foreground",
                      )}
                    >
                      Full day
                    </button>
                    <button
                      type="button"
                      disabled={selectedLeaveType?.allowHalfDay === false}
                      onClick={() => handleDurationChange("half_day")}
                      className={cn(
                        "rounded-xl border px-3 py-2 text-[12.5px] font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-50",
                        durationType === "half_day"
                          ? "border-primary bg-primary-soft text-primary"
                          : "border-border/70 bg-card text-muted-foreground hover:bg-secondary/60 hover:text-foreground",
                      )}
                    >
                      Half day (0.5)
                    </button>
                  </div>
                </div>

                {/* Dates */}
                <div
                  className={cn(
                    "grid gap-3",
                    durationType === "full_day"
                      ? "sm:grid-cols-2"
                      : "grid-cols-1",
                  )}
                >
                  <div className="space-y-1.5">
                    <Label htmlFor="leave-start-date">
                      {durationType === "half_day" ? "Leave date" : "Start date"}
                    </Label>
                    <Input
                      id="leave-start-date"
                      type="date"
                      value={startDate}
                      onChange={(event) =>
                        handleStartDateChange(event.target.value)
                      }
                      required
                    />
                  </div>
                  {durationType === "full_day" ? (
                    <div className="space-y-1.5">
                      <Label htmlFor="leave-end-date">End date</Label>
                      <Input
                        id="leave-end-date"
                        type="date"
                        value={endDate}
                        min={startDate || undefined}
                        onChange={(event) => {
                          setEndDate(event.target.value);
                          setFormError(null);
                        }}
                        required
                      />
                    </div>
                  ) : null}
                </div>

                {/* Half-day period selector */}
                {durationType === "half_day" ? (
                  <div className="space-y-1.5">
                    <Label>Half-day period</Label>
                    <div className="grid grid-cols-2 gap-2">
                      {(["first_half", "second_half"] as const).map((period) => (
                        <button
                          key={period}
                          type="button"
                          onClick={() => {
                            setHalfDayPeriod(period);
                            setFormError(null);
                          }}
                          className={cn(
                            "rounded-xl border px-3 py-2 text-[12px] font-semibold transition-all",
                            halfDayPeriod === period
                              ? "border-primary bg-primary-soft text-primary"
                              : "border-border/70 bg-card text-muted-foreground hover:bg-secondary/60 hover:text-foreground",
                          )}
                        >
                          {formatHalfDayPeriodLabel(period)}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}

                {/* Working-day preview */}
                <div
                  className={cn(
                    "rounded-2xl border p-3.5 text-[12px]",
                    preview.valid
                      ? "border-primary/20 bg-primary-soft/40"
                      : "border-destructive/30 bg-destructive/5",
                  )}
                >
                  {preview.valid && preview.totalDays !== null ? (
                    <div className="flex items-start gap-2.5">
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
                      <div className="space-y-0.5">
                        <p className="font-semibold text-foreground">
                          Estimated duration:{" "}
                          {formatLeaveDaysLabel(preview.totalDays)}
                          {durationType === "half_day"
                            ? ` (${formatHalfDayPeriodLabel(halfDayPeriod)})`
                            : ""}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {preview.note} Final duration and balance checks are
                          verified by the server.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start gap-2.5 text-destructive">
                      <AlertCircle className="mt-0.5 size-4 shrink-0" />
                      <p className="font-medium">
                        {preview.error ?? "Select valid dates."}
                      </p>
                    </div>
                  )}
                </div>

                {balanceWarning ? (
                  <div className="flex items-start gap-2 rounded-xl border border-warning/35 bg-warning-soft/50 px-3 py-2.5 text-[11.5px] text-foreground">
                    <Info className="mt-0.5 size-4 shrink-0 text-warning" />
                    <span>{balanceWarning}</span>
                  </div>
                ) : null}

                {/* Reason */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="leave-reason">Reason (optional)</Label>
                    <span className="text-[10.5px] text-muted-foreground">
                      {reason.length}/1000
                    </span>
                  </div>
                  <textarea
                    id="leave-reason"
                    rows={3}
                    maxLength={1000}
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                    placeholder="Add context for your manager or HR reviewer…"
                    className="flex w-full rounded-xl border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                </div>

                {formError ? (
                  <div className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-[12px] text-destructive">
                    <AlertCircle className="mt-0.5 size-4 shrink-0" />
                    <span>{formError}</span>
                  </div>
                ) : null}

                <Button
                  type="submit"
                  variant="gradient"
                  className="w-full"
                  loading={isSubmitting}
                  disabled={!preview.valid || isSubmitting}
                >
                  <Send className="size-4" />
                  Submit leave request
                </Button>
              </form>
            )}
          </CardContent>
        </Card>

        {/* Leave Request History */}
        <Card>
          <CardHeader className="flex-row items-start justify-between space-y-0 pb-3">
            <div>
              <h2 className="text-[15px] font-semibold tracking-tight sm:text-base">
                Your leave requests
              </h2>
              <p className="mt-0.5 text-[12px] text-muted-foreground">
                Track request status, reviewer notes, or cancel pending requests.
              </p>
            </div>
            <Badge variant="outline-muted" size="sm">
              {requests.length} {requests.length === 1 ? "request" : "requests"}
            </Badge>
          </CardHeader>
          <CardContent>
            {requests.length === 0 ? (
              <EmptyState
                icon={CalendarClock}
                title="No leave requests yet"
                description="Submitted requests will appear here with their live approval status and reviewer notes."
              />
            ) : (
              <div className="divide-y divide-border/60">
                {requests.map((req) => {
                  const statusMeta = STATUS_META[req.status];
                  return (
                    <div
                      key={req.id}
                      className="flex flex-col gap-3 py-3.5 first:pt-1 last:pb-1 sm:flex-row sm:items-start sm:justify-between"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-[13.5px] font-semibold text-foreground">
                            {req.leaveTypeName}
                          </p>
                          <Badge variant={statusMeta.variant} size="sm">
                            {statusMeta.label}
                          </Badge>
                          <span className="text-[11.5px] font-semibold text-muted-foreground">
                            {formatLeaveDaysLabel(req.totalDays)}
                          </span>
                        </div>

                        <p className="flex flex-wrap items-center gap-1.5 text-[12px] text-muted-foreground">
                          <Clock3 className="size-3.5 shrink-0" />
                          <span>
                            {formatDateRange(req.startDate, req.endDate)}
                          </span>
                          <span>·</span>
                          <span>
                            {req.durationType === "half_day" && req.halfDayPeriod
                              ? `Half day (${formatHalfDayPeriodLabel(req.halfDayPeriod)})`
                              : "Full day"}
                          </span>
                        </p>

                        {req.reason ? (
                          <p className="text-[12px] text-foreground/85">
                            {req.reason}
                          </p>
                        ) : null}

                        {req.reviewerComment ? (
                          <div className="mt-1.5 rounded-xl bg-secondary/45 px-3 py-2 text-[11.5px]">
                            <span className="font-semibold text-foreground">
                              Reviewer note:{" "}
                            </span>
                            <span className="text-muted-foreground">
                              {req.reviewerComment}
                            </span>
                          </div>
                        ) : null}
                      </div>

                      {req.status === "pending" ? (
                        <div className="shrink-0">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setCancelTarget(req)}
                            className="border-danger/30 text-danger hover:bg-danger-soft"
                          >
                            <XCircle className="size-3.5" />
                            Cancel
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Cancel pending request confirmation dialog */}
      <Dialog
        open={Boolean(cancelTarget)}
        onOpenChange={(open) => {
          if (!open && !isCancelling) setCancelTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel pending leave request?</DialogTitle>
            <DialogDescription>
              {cancelTarget
                ? `This will cancel your pending ${cancelTarget.leaveTypeName} request for ${formatDateRange(cancelTarget.startDate, cancelTarget.endDate)} (${formatLeaveDaysLabel(cancelTarget.totalDays)}). This action cannot be undone.`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              disabled={isCancelling}
              onClick={() => setCancelTarget(null)}
            >
              Keep request
            </Button>
            <Button
              type="button"
              variant="destructive"
              loading={isCancelling}
              onClick={() => void handleConfirmCancel()}
            >
              Cancel leave request
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
