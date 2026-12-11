"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CalendarClock,
  CalendarDays,
  CalendarX2,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Edit3,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";

import {
  fetchAdminLeaveBalances,
  fetchAdminLeaveRequests,
  fetchAdminLeaveTypes,
  patchAdminLeaveRequest,
  patchAdminLeaveType,
  postAdminLeaveBalance,
  postAdminLeaveType,
  validateAdminLeaveTransition,
  validateBalanceAllocationInput,
  validateLeaveTypeFormInput,
  type AdminLeaveBalanceItem,
  type AdminLeaveListData,
  type AdminLeaveRequestItem,
  type AdminLeaveTargetStatus,
  type AdminLeaveTypeItem,
} from "@/lib/admin-leave-client";
import {
  formatHalfDayPeriodLabel,
  formatLeaveDaysLabel,
  getOrgCurrentYear,
  type LeaveRequestStatus,
} from "@/lib/leave-utils";
import { EmptyState } from "@/components/shared/empty-state";
import { StatCard } from "@/components/shared/stat-card";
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
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn, formatDateShort } from "@/lib/utils";

export interface AdminLeaveEmployeeOption {
  id: string;
  employeeId: string | null;
  name: string;
  email: string;
  department: string;
}

export interface AdminLeaveDepartmentOption {
  id: string;
  name: string;
}

const REQUESTS_PAGE_SIZE = 20;

const STATUS_BADGE: Record<
  LeaveRequestStatus,
  { label: string; variant: "warning" | "success" | "danger" | "outline-muted" }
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

export function AdminLeaveManagement({
  employees,
  departments,
}: {
  employees: AdminLeaveEmployeeOption[];
  departments: AdminLeaveDepartmentOption[];
}) {
  const currentOrgYear = useMemo(() => getOrgCurrentYear(), []);
  const yearOptions = useMemo(
    () => [currentOrgYear - 1, currentOrgYear, currentOrgYear + 1],
    [currentOrgYear],
  );

  const [activeTab, setActiveTab] = useState("requests");

  // ---------------------------------------------------------------------------
  // Leave Types (shared across tabs)
  // ---------------------------------------------------------------------------
  const [leaveTypes, setLeaveTypes] = useState<AdminLeaveTypeItem[]>([]);
  const [typesLoading, setTypesLoading] = useState(true);
  const [typesError, setTypesError] = useState<string | null>(null);

  const loadLeaveTypes = useCallback(async () => {
    setTypesLoading(true);
    setTypesError(null);
    try {
      const list = await fetchAdminLeaveTypes();
      setLeaveTypes(list);
    } catch (err) {
      setTypesError(
        err instanceof Error ? err.message : "Unable to load leave types.",
      );
    } finally {
      setTypesLoading(false);
    }
  }, []);

  // ---------------------------------------------------------------------------
  // Leave Requests state & filters
  // ---------------------------------------------------------------------------
  const [reqYear, setReqYear] = useState<number>(currentOrgYear);
  const [reqStatus, setReqStatus] = useState<"all" | LeaveRequestStatus>("all");
  const [reqDepartment, setReqDepartment] = useState("");
  const [reqLeaveTypeId, setReqLeaveTypeId] = useState("");
  const [reqSearch, setReqSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [reqPage, setReqPage] = useState(0);

  const [requestsData, setRequestsData] = useState<AdminLeaveListData | null>(
    null,
  );
  const [requestsLoading, setRequestsLoading] = useState(true);
  const [requestsError, setRequestsError] = useState<string | null>(null);

  // Detail drawer + balance preview + action confirmation dialog
  const [selectedRequest, setSelectedRequest] =
    useState<AdminLeaveRequestItem | null>(null);
  const [detailBalance, setDetailBalance] =
    useState<AdminLeaveBalanceItem | null>(null);
  const [detailBalanceLoading, setDetailBalanceLoading] = useState(false);

  const [actionDialog, setActionDialog] = useState<{
    request: AdminLeaveRequestItem;
    targetStatus: AdminLeaveTargetStatus;
  } | null>(null);
  const [actionComment, setActionComment] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const [isUpdatingRequest, setIsUpdatingRequest] = useState(false);

  // ---------------------------------------------------------------------------
  // Leave Balances state & filters
  // ---------------------------------------------------------------------------
  const [balYear, setBalYear] = useState<number>(currentOrgYear);
  const [balProfileId, setBalProfileId] = useState("");
  const [balLeaveTypeId, setBalLeaveTypeId] = useState("");
  const [balances, setBalances] = useState<AdminLeaveBalanceItem[]>([]);
  const [balancesLoading, setBalancesLoading] = useState(false);
  const [balancesError, setBalancesError] = useState<string | null>(null);

  const [balanceDialogOpen, setBalanceDialogOpen] = useState(false);
  const [balFormProfileId, setBalFormProfileId] = useState("");
  const [balFormLeaveTypeId, setBalFormLeaveTypeId] = useState("");
  const [balFormYear, setBalFormYear] = useState<number>(currentOrgYear);
  const [balFormAllocated, setBalFormAllocated] = useState("0");
  const [balFormCarried, setBalFormCarried] = useState("0");
  const [balFormUsedPreview, setBalFormUsedPreview] = useState<number>(0);
  const [balFormEditingExisting, setBalFormEditingExisting] = useState(false);
  const [balFormError, setBalFormError] = useState<string | null>(null);
  const [isSavingBalance, setIsSavingBalance] = useState(false);

  // ---------------------------------------------------------------------------
  // Leave Type create/edit dialog state
  // ---------------------------------------------------------------------------
  const [typeDialogMode, setTypeDialogMode] = useState<
    "create" | "edit" | null
  >(null);
  const [editingType, setEditingType] = useState<AdminLeaveTypeItem | null>(
    null,
  );
  const [typeCode, setTypeCode] = useState("");
  const [typeName, setTypeName] = useState("");
  const [typeDescription, setTypeDescription] = useState("");
  const [typeDefaultDays, setTypeDefaultDays] = useState("0");
  const [typeIsPaid, setTypeIsPaid] = useState(true);
  const [typeRequiresBalance, setTypeRequiresBalance] = useState(true);
  const [typeAllowHalfDay, setTypeAllowHalfDay] = useState(true);
  const [typeIsActive, setTypeIsActive] = useState(true);
  const [typeFormError, setTypeFormError] = useState<string | null>(null);
  const [isSavingType, setIsSavingType] = useState(false);
  const [togglingTypeId, setTogglingTypeId] = useState<string | null>(null);

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(reqSearch);
      setReqPage(0);
    }, 250);
    return () => clearTimeout(timer);
  }, [reqSearch]);

  const loadRequests = useCallback(async () => {
    setRequestsLoading(true);
    setRequestsError(null);
    try {
      const data = await fetchAdminLeaveRequests({
        status: reqStatus,
        year: reqYear,
        department: reqDepartment || undefined,
        leaveTypeId: reqLeaveTypeId || undefined,
        search: debouncedSearch || undefined,
        limit: REQUESTS_PAGE_SIZE,
        offset: reqPage * REQUESTS_PAGE_SIZE,
      });
      setRequestsData(data);
    } catch (err) {
      setRequestsError(
        err instanceof Error ? err.message : "Unable to load leave requests.",
      );
    } finally {
      setRequestsLoading(false);
    }
  }, [
    reqStatus,
    reqYear,
    reqDepartment,
    reqLeaveTypeId,
    debouncedSearch,
    reqPage,
  ]);

  const loadBalances = useCallback(async () => {
    setBalancesLoading(true);
    setBalancesError(null);
    try {
      const data = await fetchAdminLeaveBalances({
        year: balYear,
        profileId: balProfileId || undefined,
        leaveTypeId: balLeaveTypeId || undefined,
        limit: 200,
        offset: 0,
      });
      setBalances(data.balances);
    } catch (err) {
      setBalancesError(
        err instanceof Error ? err.message : "Unable to load leave balances.",
      );
    } finally {
      setBalancesLoading(false);
    }
  }, [balYear, balProfileId, balLeaveTypeId]);

  useEffect(() => {
    void loadLeaveTypes();
  }, [loadLeaveTypes]);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  useEffect(() => {
    if (activeTab === "balances") {
      void loadBalances();
    }
  }, [activeTab, loadBalances]);

  // Load relevant balance when opening request detail drawer
  useEffect(() => {
    if (!selectedRequest) {
      setDetailBalance(null);
      return;
    }
    let cancelled = false;
    const reqYearNum = Number(selectedRequest.startDate.slice(0, 4));
    setDetailBalanceLoading(true);
    fetchAdminLeaveBalances({
      year: reqYearNum,
      profileId: selectedRequest.profileId,
      leaveTypeId: selectedRequest.leaveTypeId,
      limit: 1,
    })
      .then((res) => {
        if (!cancelled) {
          setDetailBalance(res.balances[0] ?? null);
        }
      })
      .catch(() => {
        if (!cancelled) setDetailBalance(null);
      })
      .finally(() => {
        if (!cancelled) setDetailBalanceLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedRequest]);

  // ---------------------------------------------------------------------------
  // Request action handlers
  // ---------------------------------------------------------------------------
  const openActionDialog = (
    request: AdminLeaveRequestItem,
    targetStatus: AdminLeaveTargetStatus,
  ) => {
    setActionDialog({ request, targetStatus });
    setActionComment("");
    setActionError(null);
  };

  const handleConfirmRequestAction = async () => {
    if (!actionDialog) return;
    const { request, targetStatus } = actionDialog;
    const check = validateAdminLeaveTransition(
      request.status,
      targetStatus,
      actionComment,
    );
    if (!check.valid) {
      setActionError(check.error);
      return;
    }

    setIsUpdatingRequest(true);
    setActionError(null);
    try {
      const updated = await patchAdminLeaveRequest(request.id, {
        status: targetStatus,
        reviewerComment: actionComment,
      });
      toast.success(
        targetStatus === "approved"
          ? "Leave request approved"
          : targetStatus === "rejected"
            ? "Leave request rejected"
            : "Leave request cancelled",
        {
          description: `${updated.employeeName} · ${updated.leaveTypeName} (${formatLeaveDaysLabel(updated.totalDays)})`,
        },
      );
      setActionDialog(null);
      setSelectedRequest(updated);
      await loadRequests();
      if (activeTab === "balances") {
        await loadBalances();
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Unable to update leave request.";
      setActionError(message);
      toast.error("Action failed", { description: message });
    } finally {
      setIsUpdatingRequest(false);
    }
  };

  // ---------------------------------------------------------------------------
  // Balance allocation handlers
  // ---------------------------------------------------------------------------
  const openCreateBalanceDialog = () => {
    setBalFormEditingExisting(false);
    setBalFormProfileId(balProfileId || employees[0]?.id || "");
    const paidTypes = leaveTypes.filter((t) => t.requiresBalance);
    setBalFormLeaveTypeId(
      balLeaveTypeId || paidTypes[0]?.id || leaveTypes[0]?.id || "",
    );
    setBalFormYear(balYear);
    setBalFormAllocated("0");
    setBalFormCarried("0");
    setBalFormUsedPreview(0);
    setBalFormError(null);
    setBalanceDialogOpen(true);
  };

  const openEditBalanceDialog = (row: AdminLeaveBalanceItem) => {
    setBalFormEditingExisting(true);
    setBalFormProfileId(row.profileId);
    setBalFormLeaveTypeId(row.leaveTypeId);
    setBalFormYear(row.year);
    setBalFormAllocated(String(row.allocatedDays));
    setBalFormCarried(String(row.carriedForwardDays));
    setBalFormUsedPreview(row.usedDays);
    setBalFormError(null);
    setBalanceDialogOpen(true);
  };

  const handleSaveBalance = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const allocatedNum = Number(balFormAllocated);
    const carriedNum = Number(balFormCarried);
    const check = validateBalanceAllocationInput({
      profileId: balFormProfileId,
      leaveTypeId: balFormLeaveTypeId,
      year: balFormYear,
      allocatedDays: allocatedNum,
      carriedForwardDays: carriedNum,
      existingUsedDays: balFormEditingExisting ? balFormUsedPreview : 0,
    });
    if (!check.valid) {
      setBalFormError(check.error);
      return;
    }

    setIsSavingBalance(true);
    setBalFormError(null);
    try {
      const saved = await postAdminLeaveBalance({
        profileId: balFormProfileId,
        leaveTypeId: balFormLeaveTypeId,
        year: balFormYear,
        allocatedDays: allocatedNum,
        carriedForwardDays: carriedNum,
      });
      toast.success("Leave balance saved", {
        description: `${saved.employeeName} · ${saved.leaveTypeName} (${saved.year}): ${saved.allocatedDays} allocated, ${saved.carriedForwardDays} carried forward.`,
      });
      setBalanceDialogOpen(false);
      await loadBalances();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Unable to save leave balance.";
      setBalFormError(message);
      toast.error("Could not save balance", { description: message });
    } finally {
      setIsSavingBalance(false);
    }
  };

  // ---------------------------------------------------------------------------
  // Leave Type handlers
  // ---------------------------------------------------------------------------
  const openCreateTypeDialog = () => {
    setTypeDialogMode("create");
    setEditingType(null);
    setTypeCode("");
    setTypeName("");
    setTypeDescription("");
    setTypeDefaultDays("0");
    setTypeIsPaid(true);
    setTypeRequiresBalance(true);
    setTypeAllowHalfDay(true);
    setTypeIsActive(true);
    setTypeFormError(null);
  };

  const openEditTypeDialog = (item: AdminLeaveTypeItem) => {
    setTypeDialogMode("edit");
    setEditingType(item);
    setTypeCode(item.code);
    setTypeName(item.name);
    setTypeDescription(item.description);
    setTypeDefaultDays(String(item.defaultDaysPerYear));
    setTypeIsPaid(item.isPaid);
    setTypeRequiresBalance(item.requiresBalance);
    setTypeAllowHalfDay(item.allowHalfDay);
    setTypeIsActive(item.isActive);
    setTypeFormError(null);
  };

  const handleSaveLeaveType = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    if (!typeDialogMode) return;

    const defaultDaysNum = Number(typeDefaultDays);
    const check = validateLeaveTypeFormInput(typeDialogMode, {
      code: typeCode,
      name: typeName,
      description: typeDescription,
      defaultDaysPerYear: defaultDaysNum,
      isPaid: typeIsPaid,
      requiresBalance: typeRequiresBalance,
    });
    if (!check.valid) {
      setTypeFormError(check.error);
      return;
    }

    setIsSavingType(true);
    setTypeFormError(null);
    try {
      if (typeDialogMode === "create") {
        const created = await postAdminLeaveType({
          code: typeCode,
          name: typeName,
          description: typeDescription,
          defaultDaysPerYear: defaultDaysNum,
          isPaid: typeIsPaid,
          requiresBalance: typeRequiresBalance,
          allowHalfDay: typeAllowHalfDay,
          isActive: typeIsActive,
        });
        toast.success("Leave type created", { description: created.name });
      } else if (editingType) {
        const updated = await patchAdminLeaveType(editingType.id, {
          name: typeName,
          description: typeDescription,
          defaultDaysPerYear: defaultDaysNum,
          isPaid: typeIsPaid,
          requiresBalance: typeRequiresBalance,
          allowHalfDay: typeAllowHalfDay,
          isActive: typeIsActive,
        });
        toast.success("Leave type updated", { description: updated.name });
      }
      setTypeDialogMode(null);
      await loadLeaveTypes();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Unable to save leave type.";
      setTypeFormError(message);
      toast.error("Could not save leave type", { description: message });
    } finally {
      setIsSavingType(false);
    }
  };

  const handleToggleTypeActive = async (item: AdminLeaveTypeItem) => {
    setTogglingTypeId(item.id);
    try {
      const updated = await patchAdminLeaveType(item.id, {
        isActive: !item.isActive,
      });
      toast.success(
        updated.isActive ? "Leave type activated" : "Leave type deactivated",
        { description: updated.name },
      );
      await loadLeaveTypes();
    } catch (err) {
      toast.error("Could not update leave type", {
        description:
          err instanceof Error ? err.message : "Please try again.",
      });
    } finally {
      setTogglingTypeId(null);
    }
  };

  const totalRequestsForYear = requestsData
    ? requestsData.pendingCount +
      requestsData.approvedCount +
      requestsData.rejectedCount +
      requestsData.cancelledCount
    : 0;
  const totalPages = requestsData
    ? Math.max(1, Math.ceil(requestsData.totalCount / REQUESTS_PAGE_SIZE))
    : 1;

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Overview Statistics */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
        <StatCard
          icon={<Clock3 className="size-4" />}
          label="Pending"
          value={requestsData?.pendingCount ?? 0}
          description={`Awaiting review (${reqYear})`}
          tone="warning"
        />
        <StatCard
          icon={<CheckCircle2 className="size-4" />}
          label="Approved"
          value={requestsData?.approvedCount ?? 0}
          description={`Approved in ${reqYear}`}
          tone="success"
        />
        <StatCard
          icon={<XCircle className="size-4" />}
          label="Rejected"
          value={requestsData?.rejectedCount ?? 0}
          description={`Rejected in ${reqYear}`}
          tone="danger"
        />
        <StatCard
          icon={<CalendarX2 className="size-4" />}
          label="Cancelled"
          value={requestsData?.cancelledCount ?? 0}
          description={`Cancelled in ${reqYear}`}
        />
        <StatCard
          icon={<CalendarDays className="size-4" />}
          label={`Total (${reqYear})`}
          value={totalRequestsForYear}
          description="Across active filters"
          tone="info"
        />
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="grid w-full max-w-md grid-cols-3">
          <TabsTrigger value="requests">Requests</TabsTrigger>
          <TabsTrigger value="balances">Balances</TabsTrigger>
          <TabsTrigger value="types">Leave types</TabsTrigger>
        </TabsList>

        {/* ===================================================================
            TAB 1: LEAVE REQUESTS
           =================================================================== */}
        <TabsContent value="requests" className="space-y-4">
          <Card>
            <CardHeader className="space-y-3 pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-[15px] font-semibold tracking-tight sm:text-base">
                    Leave requests
                  </h2>
                  <p className="text-[12px] text-muted-foreground">
                    Click any request to inspect employee balances, review history, or take action.
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={requestsLoading}
                  onClick={() => void loadRequests()}
                >
                  <RefreshCw
                    className={cn("size-3.5", requestsLoading && "animate-spin")}
                  />
                  Refresh
                </Button>
              </div>

              {/* Filters bar */}
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={reqSearch}
                    onChange={(event) => setReqSearch(event.target.value)}
                    placeholder="Search employee, ID, reason…"
                    className="pl-8"
                  />
                </div>

                <select
                  aria-label="Filter by status"
                  value={reqStatus}
                  onChange={(event) => {
                    setReqStatus(
                      event.target.value as "all" | LeaveRequestStatus,
                    );
                    setReqPage(0);
                  }}
                  className="flex h-10 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="all">All statuses</option>
                  <option value="pending">Pending</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                  <option value="cancelled">Cancelled</option>
                </select>

                <select
                  aria-label="Filter by year"
                  value={reqYear}
                  onChange={(event) => {
                    setReqYear(Number(event.target.value));
                    setReqPage(0);
                  }}
                  className="flex h-10 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {yearOptions.map((yr) => (
                    <option key={yr} value={yr}>
                      Year {yr}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter by department"
                  value={reqDepartment}
                  onChange={(event) => {
                    setReqDepartment(event.target.value);
                    setReqPage(0);
                  }}
                  className="flex h-10 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="">All departments</option>
                  {departments.map((dept) => (
                    <option key={dept.id} value={dept.name}>
                      {dept.name}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter by leave type"
                  value={reqLeaveTypeId}
                  onChange={(event) => {
                    setReqLeaveTypeId(event.target.value);
                    setReqPage(0);
                  }}
                  className="flex h-10 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="">All leave types</option>
                  {leaveTypes.map((type) => (
                    <option key={type.id} value={type.id}>
                      {type.name}
                    </option>
                  ))}
                </select>
              </div>
            </CardHeader>

            <CardContent className="pt-0">
              {requestsLoading && !requestsData ? (
                <div className="flex items-center justify-center gap-2 py-12 text-[13px] text-muted-foreground">
                  <Loader2 className="size-4 animate-spin text-primary" />
                  Loading leave requests…
                </div>
              ) : requestsError ? (
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-4 text-[12.5px] text-destructive">
                  <span className="flex items-center gap-2">
                    <AlertCircle className="size-4 shrink-0" />
                    {requestsError}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void loadRequests()}
                  >
                    Retry
                  </Button>
                </div>
              ) : !requestsData || requestsData.requests.length === 0 ? (
                <EmptyState
                  icon={CalendarClock}
                  title="No leave requests match these filters"
                  description="Try adjusting the status, year, department, or search criteria."
                />
              ) : (
                <>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[820px] border-collapse text-left text-[12px]">
                      <thead>
                        <tr className="border-b border-border/70 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                          <th className="px-2 py-2.5">Employee</th>
                          <th className="px-2 py-2.5">Department</th>
                          <th className="px-2 py-2.5">Leave type</th>
                          <th className="px-2 py-2.5">Dates &amp; duration</th>
                          <th className="px-2 py-2.5">Days</th>
                          <th className="px-2 py-2.5">Submitted</th>
                          <th className="px-2 py-2.5">Status</th>
                          <th className="px-2 py-2.5">Reason</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/50">
                        {requestsData.requests.map((req) => {
                          const badge = STATUS_BADGE[req.status];
                          return (
                            <tr
                              key={req.id}
                              onClick={() => setSelectedRequest(req)}
                              className="cursor-pointer transition-colors hover:bg-secondary/40"
                            >
                              <td className="px-2 py-3">
                                <p className="font-semibold text-foreground">
                                  {req.employeeName}
                                </p>
                                <p className="text-[10.5px] text-muted-foreground">
                                  {req.employeeId ?? "No ID"}
                                </p>
                              </td>
                              <td className="px-2 py-3 text-muted-foreground">
                                {req.department}
                              </td>
                              <td className="px-2 py-3 font-medium">
                                {req.leaveTypeName}
                              </td>
                              <td className="px-2 py-3">
                                <p className="font-medium text-foreground">
                                  {formatDateRange(req.startDate, req.endDate)}
                                </p>
                                <p className="text-[10.5px] text-muted-foreground">
                                  {req.durationType === "half_day" &&
                                  req.halfDayPeriod
                                    ? `Half day (${formatHalfDayPeriodLabel(req.halfDayPeriod)})`
                                    : "Full day"}
                                </p>
                              </td>
                              <td className="px-2 py-3 font-semibold">
                                {formatLeaveDaysLabel(req.totalDays)}
                              </td>
                              <td className="px-2 py-3 text-muted-foreground">
                                {formatDateShort(req.createdAt)}
                              </td>
                              <td className="px-2 py-3">
                                <Badge variant={badge.variant} size="sm">
                                  {badge.label}
                                </Badge>
                              </td>
                              <td className="max-w-[200px] truncate px-2 py-3 text-muted-foreground">
                                {req.reason || "—"}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Pagination */}
                  <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-3 text-[12px] text-muted-foreground">
                    <span>
                      Showing{" "}
                      <strong className="text-foreground">
                        {reqPage * REQUESTS_PAGE_SIZE + 1}
                      </strong>
                      –
                      <strong className="text-foreground">
                        {Math.min(
                          (reqPage + 1) * REQUESTS_PAGE_SIZE,
                          requestsData.totalCount,
                        )}
                      </strong>{" "}
                      of{" "}
                      <strong className="text-foreground">
                        {requestsData.totalCount}
                      </strong>
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={reqPage === 0 || requestsLoading}
                        onClick={() => setReqPage((p) => Math.max(0, p - 1))}
                      >
                        <ChevronLeft className="size-3.5" />
                        Previous
                      </Button>
                      <span className="px-2 text-[11.5px]">
                        Page {reqPage + 1} / {totalPages}
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={reqPage + 1 >= totalPages || requestsLoading}
                        onClick={() => setReqPage((p) => p + 1)}
                      >
                        Next
                        <ChevronRight className="size-3.5" />
                      </Button>
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ===================================================================
            TAB 2: LEAVE BALANCES
           =================================================================== */}
        <TabsContent value="balances" className="space-y-4">
          <Card>
            <CardHeader className="space-y-3 pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-[15px] font-semibold tracking-tight sm:text-base">
                    Employee leave balances
                  </h2>
                  <p className="text-[12px] text-muted-foreground">
                    Allocate annual and carried-forward days in 0.5-day increments. Used days are managed automatically by approved requests.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={balancesLoading}
                    onClick={() => void loadBalances()}
                  >
                    <RefreshCw
                      className={cn(
                        "size-3.5",
                        balancesLoading && "animate-spin",
                      )}
                    />
                    Refresh
                  </Button>
                  <Button
                    variant="gradient"
                    size="sm"
                    onClick={openCreateBalanceDialog}
                  >
                    <Plus className="size-4" />
                    Allocate balance
                  </Button>
                </div>
              </div>

              {/* Balance filters */}
              <div className="grid gap-2.5 sm:grid-cols-3">
                <select
                  aria-label="Filter balances by employee"
                  value={balProfileId}
                  onChange={(event) => setBalProfileId(event.target.value)}
                  className="flex h-10 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="">All employees</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name}
                      {emp.employeeId ? ` (${emp.employeeId})` : ""}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter balances by leave type"
                  value={balLeaveTypeId}
                  onChange={(event) => setBalLeaveTypeId(event.target.value)}
                  className="flex h-10 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="">All leave types</option>
                  {leaveTypes.map((type) => (
                    <option key={type.id} value={type.id}>
                      {type.name}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter balances by year"
                  value={balYear}
                  onChange={(event) => setBalYear(Number(event.target.value))}
                  className="flex h-10 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {yearOptions.map((yr) => (
                    <option key={yr} value={yr}>
                      Year {yr}
                    </option>
                  ))}
                </select>
              </div>
            </CardHeader>

            <CardContent className="pt-0">
              {balancesLoading && balances.length === 0 ? (
                <div className="flex items-center justify-center gap-2 py-12 text-[13px] text-muted-foreground">
                  <Loader2 className="size-4 animate-spin text-primary" />
                  Loading leave balances…
                </div>
              ) : balancesError ? (
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-4 text-[12.5px] text-destructive">
                  <span className="flex items-center gap-2">
                    <AlertCircle className="size-4 shrink-0" />
                    {balancesError}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void loadBalances()}
                  >
                    Retry
                  </Button>
                </div>
              ) : balances.length === 0 ? (
                <EmptyState
                  icon={SlidersHorizontal}
                  title={`No leave balances allocated for ${balYear}`}
                  description="Use Allocate balance to explicitly assign annual and carried-forward days for employees."
                  action={
                    <Button
                      variant="gradient"
                      size="sm"
                      onClick={openCreateBalanceDialog}
                    >
                      <Plus className="size-4" />
                      Allocate balance
                    </Button>
                  }
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[780px] border-collapse text-left text-[12px]">
                    <thead>
                      <tr className="border-b border-border/70 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                        <th className="px-2 py-2.5">Employee</th>
                        <th className="px-2 py-2.5">Department</th>
                        <th className="px-2 py-2.5">Leave type</th>
                        <th className="px-2 py-2.5">Year</th>
                        <th className="px-2 py-2.5">Allocated</th>
                        <th className="px-2 py-2.5">Carried</th>
                        <th className="px-2 py-2.5">Used</th>
                        <th className="px-2 py-2.5">Pending</th>
                        <th className="px-2 py-2.5">Remaining</th>
                        <th className="px-2 py-2.5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/50">
                      {balances.map((bal) => (
                        <tr key={`${bal.profileId}-${bal.leaveTypeId}-${bal.year}`}>
                          <td className="px-2 py-3">
                            <p className="font-semibold text-foreground">
                              {bal.employeeName}
                            </p>
                            <p className="text-[10.5px] text-muted-foreground">
                              {bal.employeeId ?? "No ID"}
                            </p>
                          </td>
                          <td className="px-2 py-3 text-muted-foreground">
                            {bal.department}
                          </td>
                          <td className="px-2 py-3 font-medium">
                            {bal.leaveTypeName}
                          </td>
                          <td className="px-2 py-3 text-muted-foreground">
                            {bal.year}
                          </td>
                          <td className="px-2 py-3 font-semibold">
                            {bal.allocatedDays}
                          </td>
                          <td className="px-2 py-3">{bal.carriedForwardDays}</td>
                          <td className="px-2 py-3 text-muted-foreground">
                            {bal.usedDays}
                          </td>
                          <td className="px-2 py-3 text-warning font-medium">
                            {bal.pendingDays}
                          </td>
                          <td className="px-2 py-3 font-semibold text-success">
                            {bal.remainingDays}
                          </td>
                          <td className="px-2 py-3 text-right">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openEditBalanceDialog(bal)}
                            >
                              <Edit3 className="size-3.5" />
                              Edit
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ===================================================================
            TAB 3: LEAVE TYPES
           =================================================================== */}
        <TabsContent value="types" className="space-y-4">
          <Card>
            <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0 pb-3">
              <div>
                <h2 className="text-[15px] font-semibold tracking-tight sm:text-base">
                  Leave types
                </h2>
                <p className="text-[12px] text-muted-foreground">
                  Configure active leave policies. Leave type codes are immutable and types are deactivated rather than deleted.
                </p>
              </div>
              <Button
                variant="gradient"
                size="sm"
                onClick={openCreateTypeDialog}
              >
                <Plus className="size-4" />
                Create leave type
              </Button>
            </CardHeader>
            <CardContent className="pt-0">
              {typesLoading && leaveTypes.length === 0 ? (
                <div className="flex items-center justify-center gap-2 py-12 text-[13px] text-muted-foreground">
                  <Loader2 className="size-4 animate-spin text-primary" />
                  Loading leave types…
                </div>
              ) : typesError ? (
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-4 text-[12.5px] text-destructive">
                  <span className="flex items-center gap-2">
                    <AlertCircle className="size-4 shrink-0" />
                    {typesError}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void loadLeaveTypes()}
                  >
                    Retry
                  </Button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] border-collapse text-left text-[12px]">
                    <thead>
                      <tr className="border-b border-border/70 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                        <th className="px-2 py-2.5">Code</th>
                        <th className="px-2 py-2.5">Name &amp; description</th>
                        <th className="px-2 py-2.5">Default / yr</th>
                        <th className="px-2 py-2.5">Paid</th>
                        <th className="px-2 py-2.5">Balance</th>
                        <th className="px-2 py-2.5">Half-day</th>
                        <th className="px-2 py-2.5">Status</th>
                        <th className="px-2 py-2.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/50">
                      {leaveTypes.map((type) => (
                        <tr key={type.id}>
                          <td className="px-2 py-3 font-mono text-[11px] font-semibold">
                            {type.code}
                          </td>
                          <td className="px-2 py-3">
                            <p className="font-semibold text-foreground">
                              {type.name}
                            </p>
                            {type.description ? (
                              <p className="text-[10.5px] text-muted-foreground">
                                {type.description}
                              </p>
                            ) : null}
                          </td>
                          <td className="px-2 py-3 font-medium">
                            {type.defaultDaysPerYear}
                          </td>
                          <td className="px-2 py-3">
                            <Badge
                              variant={type.isPaid ? "soft" : "outline-muted"}
                              size="sm"
                            >
                              {type.isPaid ? "Paid" : "Unpaid"}
                            </Badge>
                          </td>
                          <td className="px-2 py-3 text-muted-foreground">
                            {type.requiresBalance ? "Required" : "Not required"}
                          </td>
                          <td className="px-2 py-3 text-muted-foreground">
                            {type.allowHalfDay ? "Supported" : "Full-day only"}
                          </td>
                          <td className="px-2 py-3">
                            <Badge
                              variant={type.isActive ? "success" : "outline-muted"}
                              size="sm"
                            >
                              {type.isActive ? "Active" : "Inactive"}
                            </Badge>
                          </td>
                          <td className="px-2 py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => openEditTypeDialog(type)}
                              >
                                <Edit3 className="size-3.5" />
                                Edit
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                loading={togglingTypeId === type.id}
                                onClick={() => void handleToggleTypeActive(type)}
                              >
                                {type.isActive ? "Deactivate" : "Activate"}
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* =====================================================================
          REQUEST DETAILS DRAWER
         ===================================================================== */}
      <Sheet
        open={Boolean(selectedRequest)}
        onOpenChange={(open) => {
          if (!open) setSelectedRequest(null);
        }}
      >
        <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
          {selectedRequest ? (
            <>
              <SheetHeader>
                <SheetTitle className="flex items-center gap-2">
                  <span>{selectedRequest.employeeName}</span>
                  <Badge
                    variant={STATUS_BADGE[selectedRequest.status].variant}
                    size="sm"
                  >
                    {STATUS_BADGE[selectedRequest.status].label}
                  </Badge>
                </SheetTitle>
                <SheetDescription>
                  {selectedRequest.employeeId ?? "No employee ID"} ·{" "}
                  {selectedRequest.designation} · {selectedRequest.department}
                </SheetDescription>
              </SheetHeader>

              <div className="mt-5 space-y-4 px-5 pb-6 text-[12.5px] sm:px-6">
                <div className="grid grid-cols-2 gap-3 rounded-2xl border border-border/60 bg-secondary/25 p-3.5">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      Leave type
                    </p>
                    <p className="mt-0.5 font-semibold">
                      {selectedRequest.leaveTypeName}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      Requested days
                    </p>
                    <p className="mt-0.5 font-semibold">
                      {formatLeaveDaysLabel(selectedRequest.totalDays)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      Dates
                    </p>
                    <p className="mt-0.5 font-medium">
                      {formatDateRange(
                        selectedRequest.startDate,
                        selectedRequest.endDate,
                      )}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      Duration
                    </p>
                    <p className="mt-0.5 font-medium">
                      {selectedRequest.durationType === "half_day" &&
                      selectedRequest.halfDayPeriod
                        ? `Half day (${formatHalfDayPeriodLabel(selectedRequest.halfDayPeriod)})`
                        : "Full day"}
                    </p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      Employee email
                    </p>
                    <p className="mt-0.5 text-muted-foreground">
                      {selectedRequest.employeeEmail || "—"}
                    </p>
                  </div>
                </div>

                {/* Reason */}
                <div className="rounded-2xl border border-border/60 p-3.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Employee reason
                  </p>
                  <p className="mt-1 text-foreground">
                    {selectedRequest.reason || "No reason provided."}
                  </p>
                </div>

                {/* Relevant balance */}
                <div className="rounded-2xl border border-border/60 p-3.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Balance ({selectedRequest.startDate.slice(0, 4)})
                  </p>
                  {!selectedRequest.requiresBalance ? (
                    <p className="mt-1 text-muted-foreground">
                      Unpaid / non-balance leave type — no paid balance deduction.
                    </p>
                  ) : detailBalanceLoading ? (
                    <p className="mt-1 flex items-center gap-1.5 text-muted-foreground">
                      <Loader2 className="size-3.5 animate-spin" />
                      Loading balance…
                    </p>
                  ) : detailBalance ? (
                    <div className="mt-2 grid grid-cols-4 gap-2 text-center">
                      <div className="rounded-xl bg-secondary/40 p-2">
                        <p className="text-[9.5px] text-muted-foreground">
                          Entitled
                        </p>
                        <p className="font-bold">
                          {detailBalance.totalEntitledDays}
                        </p>
                      </div>
                      <div className="rounded-xl bg-secondary/40 p-2">
                        <p className="text-[9.5px] text-muted-foreground">
                          Used
                        </p>
                        <p className="font-bold">{detailBalance.usedDays}</p>
                      </div>
                      <div className="rounded-xl bg-secondary/40 p-2">
                        <p className="text-[9.5px] text-muted-foreground">
                          Pending
                        </p>
                        <p className="font-bold text-warning">
                          {detailBalance.pendingDays}
                        </p>
                      </div>
                      <div className="rounded-xl bg-secondary/40 p-2">
                        <p className="text-[9.5px] text-muted-foreground">
                          Remaining
                        </p>
                        <p className="font-bold text-success">
                          {detailBalance.remainingDays}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <p className="mt-1 text-warning">
                      No balance allocated yet for this employee and leave type.
                    </p>
                  )}
                </div>

                {/* Previous reviewer comment */}
                {selectedRequest.reviewerComment || selectedRequest.reviewerName ? (
                  <div className="rounded-2xl border border-border/60 bg-secondary/20 p-3.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      Reviewer notes
                    </p>
                    {selectedRequest.reviewerName ? (
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        Reviewed by {selectedRequest.reviewerName}
                      </p>
                    ) : null}
                    <p className="mt-1 text-foreground">
                      {selectedRequest.reviewerComment || "—"}
                    </p>
                  </div>
                ) : null}

                {/* Admin actions */}
                {selectedRequest.status === "pending" ? (
                  <div className="flex flex-wrap gap-2 pt-2">
                    <Button
                      variant="success"
                      size="sm"
                      onClick={() =>
                        openActionDialog(selectedRequest, "approved")
                      }
                    >
                      <Check className="size-3.5" />
                      Approve
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() =>
                        openActionDialog(selectedRequest, "rejected")
                      }
                    >
                      <X className="size-3.5" />
                      Reject
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        openActionDialog(selectedRequest, "cancelled")
                      }
                    >
                      Cancel request
                    </Button>
                  </div>
                ) : selectedRequest.status === "approved" ? (
                  <div className="pt-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="border-danger/30 text-danger hover:bg-danger-soft"
                      onClick={() =>
                        openActionDialog(selectedRequest, "cancelled")
                      }
                    >
                      <XCircle className="size-3.5" />
                      Cancel approved leave
                    </Button>
                  </div>
                ) : (
                  <p className="text-[11.5px] text-muted-foreground">
                    This request is finalized ({selectedRequest.status}) and cannot be modified.
                  </p>
                )}
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>

      {/* =====================================================================
          ACTION CONFIRMATION DIALOG
         ===================================================================== */}
      <Dialog
        open={Boolean(actionDialog)}
        onOpenChange={(open) => {
          if (!open && !isUpdatingRequest) setActionDialog(null);
        }}
      >
        <DialogContent>
          {actionDialog ? (
            <>
              <DialogHeader>
                <DialogTitle>
                  {actionDialog.targetStatus === "approved"
                    ? "Approve leave request?"
                    : actionDialog.targetStatus === "rejected"
                      ? "Reject leave request?"
                      : actionDialog.request.status === "approved"
                        ? "Cancel approved leave?"
                        : "Cancel pending leave request?"}
                </DialogTitle>
                <DialogDescription>
                  {actionDialog.request.employeeName} ·{" "}
                  {actionDialog.request.leaveTypeName} (
                  {formatLeaveDaysLabel(actionDialog.request.totalDays)}) for{" "}
                  {formatDateRange(
                    actionDialog.request.startDate,
                    actionDialog.request.endDate,
                  )}
                  .
                  {actionDialog.request.status === "approved" &&
                  actionDialog.targetStatus === "cancelled"
                    ? " Any deducted paid balance will be restored automatically."
                    : ""}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-1.5">
                <Label htmlFor="admin-action-comment">
                  Reviewer comment{" "}
                  {actionDialog.targetStatus === "rejected" ||
                  (actionDialog.request.status === "approved" &&
                    actionDialog.targetStatus === "cancelled")
                    ? "(required)"
                    : "(optional)"}
                </Label>
                <textarea
                  id="admin-action-comment"
                  rows={3}
                  maxLength={1000}
                  value={actionComment}
                  onChange={(event) => {
                    setActionComment(event.target.value);
                    setActionError(null);
                  }}
                  placeholder={
                    actionDialog.targetStatus === "rejected"
                      ? "Explain why this request is being rejected…"
                      : actionDialog.request.status === "approved"
                        ? "Explain why this approved leave is being cancelled…"
                        : "Add an optional note for the employee…"
                  }
                  className="flex w-full rounded-xl border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>

              {actionError ? (
                <div className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-[12px] text-destructive">
                  <AlertCircle className="mt-0.5 size-4 shrink-0" />
                  <span>{actionError}</span>
                </div>
              ) : null}

              <DialogFooter className="gap-2 sm:gap-0">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isUpdatingRequest}
                  onClick={() => setActionDialog(null)}
                >
                  Back
                </Button>
                <Button
                  type="button"
                  variant={
                    actionDialog.targetStatus === "approved"
                      ? "success"
                      : "destructive"
                  }
                  loading={isUpdatingRequest}
                  onClick={() => void handleConfirmRequestAction()}
                >
                  Confirm
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* =====================================================================
          BALANCE ALLOCATION / UPDATE DIALOG (never edits used_days)
         ===================================================================== */}
      <Dialog
        open={balanceDialogOpen}
        onOpenChange={(open) => {
          if (!open && !isSavingBalance) setBalanceDialogOpen(false);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {balFormEditingExisting
                ? "Update leave balance"
                : "Allocate leave balance"}
            </DialogTitle>
            <DialogDescription>
              Set annual allocated and carried-forward days in 0.5-day increments. Used days are preserved and managed automatically by approved requests.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveBalance} className="space-y-3.5">
            <div className="space-y-1.5">
              <Label htmlFor="bal-employee">Employee</Label>
              <select
                id="bal-employee"
                disabled={balFormEditingExisting}
                value={balFormProfileId}
                onChange={(event) => setBalFormProfileId(event.target.value)}
                className="flex h-10 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm disabled:opacity-60"
              >
                <option value="">Select employee…</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name}
                    {emp.employeeId ? ` (${emp.employeeId})` : ""}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="bal-type">Leave type</Label>
                <select
                  id="bal-type"
                  disabled={balFormEditingExisting}
                  value={balFormLeaveTypeId}
                  onChange={(event) => setBalFormLeaveTypeId(event.target.value)}
                  className="flex h-10 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm disabled:opacity-60"
                >
                  <option value="">Select leave type…</option>
                  {leaveTypes.map((type) => (
                    <option key={type.id} value={type.id}>
                      {type.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="bal-year">Year</Label>
                <Input
                  id="bal-year"
                  type="number"
                  min={2020}
                  max={2100}
                  disabled={balFormEditingExisting}
                  value={balFormYear}
                  onChange={(event) =>
                    setBalFormYear(Number(event.target.value))
                  }
                  required
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="bal-allocated">Allocated days</Label>
                <Input
                  id="bal-allocated"
                  type="number"
                  min={0}
                  max={366}
                  step={0.5}
                  value={balFormAllocated}
                  onChange={(event) => {
                    setBalFormAllocated(event.target.value);
                    setBalFormError(null);
                  }}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="bal-carried">Carried-forward days</Label>
                <Input
                  id="bal-carried"
                  type="number"
                  min={0}
                  max={366}
                  step={0.5}
                  value={balFormCarried}
                  onChange={(event) => {
                    setBalFormCarried(event.target.value);
                    setBalFormError(null);
                  }}
                  required
                />
              </div>
            </div>

            {balFormEditingExisting ? (
              <p className="rounded-xl bg-secondary/40 px-3 py-2 text-[11.5px] text-muted-foreground">
                Currently used:{" "}
                <strong className="text-foreground">
                  {formatLeaveDaysLabel(balFormUsedPreview)}
                </strong>{" "}
                (read-only, system-managed).
              </p>
            ) : null}

            {balFormError ? (
              <div className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-[12px] text-destructive">
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <span>{balFormError}</span>
              </div>
            ) : null}

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                type="button"
                variant="outline"
                disabled={isSavingBalance}
                onClick={() => setBalanceDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="gradient"
                loading={isSavingBalance}
              >
                Save balance
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* =====================================================================
          LEAVE TYPE CREATE / EDIT DIALOG
         ===================================================================== */}
      <Dialog
        open={Boolean(typeDialogMode)}
        onOpenChange={(open) => {
          if (!open && !isSavingType) setTypeDialogMode(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {typeDialogMode === "create"
                ? "Create leave type"
                : "Edit leave type"}
            </DialogTitle>
            <DialogDescription>
              {typeDialogMode === "create"
                ? "Add a new configurable leave type. Default annual days are informational and never auto-allocated."
                : "Update leave type settings. Code cannot be changed, and balance tracking cannot be changed once requests exist."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveLeaveType} className="space-y-3.5">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="lt-code">Code</Label>
                <Input
                  id="lt-code"
                  value={typeCode}
                  disabled={typeDialogMode === "edit"}
                  onChange={(event) => {
                    setTypeCode(event.target.value);
                    setTypeFormError(null);
                  }}
                  placeholder="e.g. bereavement"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="lt-name">Name</Label>
                <Input
                  id="lt-name"
                  value={typeName}
                  onChange={(event) => {
                    setTypeName(event.target.value);
                    setTypeFormError(null);
                  }}
                  placeholder="e.g. Bereavement Leave"
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lt-description">Description</Label>
              <Input
                id="lt-description"
                value={typeDescription}
                onChange={(event) => setTypeDescription(event.target.value)}
                placeholder="Brief policy description"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lt-default-days">
                Default days per year (optional reference)
              </Label>
              <Input
                id="lt-default-days"
                type="number"
                min={0}
                max={366}
                step={0.5}
                value={typeDefaultDays}
                onChange={(event) => setTypeDefaultDays(event.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-[12.5px]">
              <label className="flex items-center gap-2 rounded-xl border border-border/70 px-3 py-2">
                <input
                  type="checkbox"
                  checked={typeIsPaid}
                  onChange={(event) => {
                    const checked = event.target.checked;
                    setTypeIsPaid(checked);
                    if (!checked) setTypeRequiresBalance(false);
                  }}
                />
                <span>Paid leave</span>
              </label>
              <label className="flex items-center gap-2 rounded-xl border border-border/70 px-3 py-2">
                <input
                  type="checkbox"
                  disabled={!typeIsPaid}
                  checked={typeRequiresBalance}
                  onChange={(event) =>
                    setTypeRequiresBalance(event.target.checked)
                  }
                />
                <span>Requires balance</span>
              </label>
              <label className="flex items-center gap-2 rounded-xl border border-border/70 px-3 py-2">
                <input
                  type="checkbox"
                  checked={typeAllowHalfDay}
                  onChange={(event) =>
                    setTypeAllowHalfDay(event.target.checked)
                  }
                />
                <span>Allow half-day</span>
              </label>
              <label className="flex items-center gap-2 rounded-xl border border-border/70 px-3 py-2">
                <input
                  type="checkbox"
                  checked={typeIsActive}
                  onChange={(event) => setTypeIsActive(event.target.checked)}
                />
                <span>Active</span>
              </label>
            </div>

            {typeFormError ? (
              <div className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-[12px] text-destructive">
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <span>{typeFormError}</span>
              </div>
            ) : null}

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                type="button"
                variant="outline"
                disabled={isSavingType}
                onClick={() => setTypeDialogMode(null)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="gradient" loading={isSavingType}>
                {typeDialogMode === "create" ? "Create type" : "Save changes"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
