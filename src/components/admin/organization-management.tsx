"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Briefcase,
  Building2,
  Loader2,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  RotateCcw,
  Search,
  UserRound,
  Users,
} from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import type { DepartmentRecord, DesignationRecord } from "@/lib/server/org";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export interface HeadCandidateOption {
  id: string;
  name: string;
  email: string;
  designation: string;
}

const SELECT_CLASS =
  "flex h-10 w-full rounded-xl border border-input bg-card/70 px-3 text-[13px] shadow-sm outline-none transition-colors hover:border-border focus:border-primary/50 focus:ring-4 focus:ring-primary/10 disabled:cursor-not-allowed disabled:opacity-60";

const FILTER_SELECT_CLASS =
  "h-9 rounded-xl border border-input bg-card/60 px-2.5 text-[11.5px] font-medium text-foreground shadow-sm outline-none transition-colors hover:border-border focus:border-primary/50 focus:ring-4 focus:ring-primary/10";

export function OrganizationManagement({
  initialDepartments,
  initialDesignations,
  headCandidates,
  initialLoadError = null,
}: {
  initialDepartments: DepartmentRecord[];
  initialDesignations: DesignationRecord[];
  headCandidates: HeadCandidateOption[];
  initialLoadError?: string | null;
}) {
  const router = useRouter();
  const [departments, setDepartments] =
    useState<DepartmentRecord[]>(initialDepartments);
  const [designations, setDesignations] =
    useState<DesignationRecord[]>(initialDesignations);
  const [loadError, setLoadError] = useState<string | null>(initialLoadError);
  const [refreshing, setRefreshing] = useState(false);

  // Department filters
  const [deptSearch, setDeptSearch] = useState("");
  const [deptStatusFilter, setDeptStatusFilter] = useState<
    "all" | "active" | "inactive"
  >("all");

  // Designation filters
  const [desigSearch, setDesigSearch] = useState("");
  const [desigDeptFilter, setDesigDeptFilter] = useState<string>("all");
  const [desigStatusFilter, setDesigStatusFilter] = useState<
    "all" | "active" | "inactive"
  >("all");

  // Department Create/Edit modal state
  const [deptModalOpen, setDeptModalOpen] = useState(false);
  const [editingDept, setEditingDept] = useState<DepartmentRecord | null>(null);
  const [deptForm, setDeptForm] = useState({
    name: "",
    description: "",
    headProfileId: "",
  });
  const [deptSaving, setDeptSaving] = useState(false);
  const [deptFormError, setDeptFormError] = useState<string | null>(null);

  // Designation Create/Edit modal state
  const [desigModalOpen, setDesigModalOpen] = useState(false);
  const [editingDesig, setEditingDesig] = useState<DesignationRecord | null>(
    null,
  );
  const [desigForm, setDesigForm] = useState({
    name: "",
    departmentId: "",
    description: "",
  });
  const [desigSaving, setDesigSaving] = useState(false);
  const [desigFormError, setDesigFormError] = useState<string | null>(null);

  // Soft Deactivate / Reactivate confirmation state
  const [toggleTarget, setToggleTarget] = useState<
    | { kind: "department"; item: DepartmentRecord; nextActive: boolean }
    | { kind: "designation"; item: DesignationRecord; nextActive: boolean }
    | null
  >(null);
  const [toggleBusy, setToggleBusy] = useState(false);

  const reloadAll = async () => {
    setRefreshing(true);
    setLoadError(null);
    try {
      const [deptRes, desigRes] = await Promise.all([
        fetch("/api/departments", { cache: "no-store" }),
        fetch("/api/designations", { cache: "no-store" }),
      ]);
      const deptPayload = (await deptRes.json().catch(() => ({}))) as {
        departments?: DepartmentRecord[];
        error?: string;
      };
      const desigPayload = (await desigRes.json().catch(() => ({}))) as {
        designations?: DesignationRecord[];
        error?: string;
      };
      if (!deptRes.ok) {
        throw new Error(deptPayload.error ?? "Could not load departments.");
      }
      if (!desigRes.ok) {
        throw new Error(desigPayload.error ?? "Could not load designations.");
      }
      setDepartments(deptPayload.departments ?? []);
      setDesignations(desigPayload.designations ?? []);
      router.refresh();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Could not refresh organization data.";
      setLoadError(message);
      toast.error("Refresh failed", { description: message });
    } finally {
      setRefreshing(false);
    }
  };

  const activeDepartments = useMemo(
    () => departments.filter((dept) => dept.isActive),
    [departments],
  );

  const filteredDepartments = useMemo(() => {
    const q = deptSearch.trim().toLowerCase();
    return departments.filter((dept) => {
      if (deptStatusFilter === "active" && !dept.isActive) return false;
      if (deptStatusFilter === "inactive" && dept.isActive) return false;
      if (!q) return true;
      const headName = dept.headProfile
        ? `${dept.headProfile.firstName} ${dept.headProfile.lastName}`.toLowerCase()
        : "";
      return (
        dept.name.toLowerCase().includes(q) ||
        dept.description.toLowerCase().includes(q) ||
        headName.includes(q)
      );
    });
  }, [departments, deptSearch, deptStatusFilter]);

  const filteredDesignations = useMemo(() => {
    const q = desigSearch.trim().toLowerCase();
    return designations.filter((desig) => {
      if (desigStatusFilter === "active" && !desig.isActive) return false;
      if (desigStatusFilter === "inactive" && desig.isActive) return false;
      if (desigDeptFilter === "global" && desig.departmentId !== null) {
        return false;
      }
      if (
        desigDeptFilter !== "all" &&
        desigDeptFilter !== "global" &&
        desig.departmentId !== desigDeptFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        desig.name.toLowerCase().includes(q) ||
        desig.description.toLowerCase().includes(q) ||
        (desig.departmentName ?? "").toLowerCase().includes(q)
      );
    });
  }, [designations, desigSearch, desigDeptFilter, desigStatusFilter]);

  const openCreateDepartment = () => {
    setEditingDept(null);
    setDeptForm({ name: "", description: "", headProfileId: "" });
    setDeptFormError(null);
    setDeptModalOpen(true);
  };

  const openEditDepartment = (dept: DepartmentRecord) => {
    setEditingDept(dept);
    setDeptForm({
      name: dept.name,
      description: dept.description,
      headProfileId: dept.headProfileId ?? "",
    });
    setDeptFormError(null);
    setDeptModalOpen(true);
  };

  const handleSaveDepartment = async (event: React.FormEvent) => {
    event.preventDefault();
    if (deptSaving) return;
    setDeptFormError(null);

    if (!deptForm.name.trim()) {
      setDeptFormError("Department name is required.");
      return;
    }

    setDeptSaving(true);
    try {
      const url = editingDept
        ? `/api/departments/${editingDept.id}`
        : "/api/departments";
      const method = editingDept ? "PATCH" : "POST";

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: deptForm.name.trim(),
          description: deptForm.description.trim(),
          headProfileId: deptForm.headProfileId || null,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        department?: DepartmentRecord;
        error?: string;
      };

      if (!response.ok || !payload.department) {
        throw new Error(payload.error ?? "Could not save department.");
      }

      toast.success(
        editingDept ? "Department updated" : "Department created",
        {
          description: editingDept
            ? `${payload.department.name} has been updated.`
            : `${payload.department.name} is ready for employee assignments.`,
        },
      );
      setDeptModalOpen(false);
      await reloadAll();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Could not save department.";
      setDeptFormError(message);
    } finally {
      setDeptSaving(false);
    }
  };

  const openCreateDesignation = () => {
    setEditingDesig(null);
    setDesigForm({ name: "", departmentId: "", description: "" });
    setDesigFormError(null);
    setDesigModalOpen(true);
  };

  const openEditDesignation = (desig: DesignationRecord) => {
    setEditingDesig(desig);
    setDesigForm({
      name: desig.name,
      departmentId: desig.departmentId ?? "",
      description: desig.description,
    });
    setDesigFormError(null);
    setDesigModalOpen(true);
  };

  const handleSaveDesignation = async (event: React.FormEvent) => {
    event.preventDefault();
    if (desigSaving) return;
    setDesigFormError(null);

    if (!desigForm.name.trim()) {
      setDesigFormError("Designation name is required.");
      return;
    }

    setDesigSaving(true);
    try {
      const url = editingDesig
        ? `/api/designations/${editingDesig.id}`
        : "/api/designations";
      const method = editingDesig ? "PATCH" : "POST";

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: desigForm.name.trim(),
          departmentId: desigForm.departmentId || null,
          description: desigForm.description.trim(),
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        designation?: DesignationRecord;
        error?: string;
      };

      if (!response.ok || !payload.designation) {
        throw new Error(payload.error ?? "Could not save designation.");
      }

      toast.success(
        editingDesig ? "Designation updated" : "Designation created",
        {
          description: editingDesig
            ? `${payload.designation.name} has been updated.`
            : `${payload.designation.name} is now available for assignments.`,
        },
      );
      setDesigModalOpen(false);
      await reloadAll();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Could not save designation.";
      setDesigFormError(message);
    } finally {
      setDesigSaving(false);
    }
  };

  const handleConfirmToggle = async () => {
    if (!toggleTarget || toggleBusy) return;
    setToggleBusy(true);
    try {
      const endpoint =
        toggleTarget.kind === "department"
          ? `/api/departments/${toggleTarget.item.id}`
          : `/api/designations/${toggleTarget.item.id}`;

      const response = await fetch(endpoint, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: toggleTarget.nextActive }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
      };

      if (!response.ok) {
        throw new Error(
          payload.error ??
            `Could not ${toggleTarget.nextActive ? "reactivate" : "deactivate"} ${toggleTarget.kind}.`,
        );
      }

      toast.success(
        toggleTarget.nextActive
          ? `${toggleTarget.kind === "department" ? "Department" : "Designation"} reactivated`
          : `${toggleTarget.kind === "department" ? "Department" : "Designation"} deactivated`,
        {
          description: `${toggleTarget.item.name} has been updated. Existing employee assignments remain intact.`,
        },
      );
      setToggleTarget(null);
      await reloadAll();
    } catch (error) {
      toast.error("Status update failed", {
        description:
          error instanceof Error ? error.message : "Please try again.",
      });
    } finally {
      setToggleBusy(false);
    }
  };

  const designationDepartmentOptions = useMemo(() => {
    const base = [...activeDepartments];
    if (
      editingDesig?.departmentId &&
      !base.some((dept) => dept.id === editingDesig.departmentId)
    ) {
      const inactiveMatch = departments.find(
        (dept) => dept.id === editingDesig.departmentId,
      );
      if (inactiveMatch) base.push(inactiveMatch);
    }
    return base;
  }, [activeDepartments, departments, editingDesig]);

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        eyebrow="Admin · Organization"
        title="Departments & Designations"
        description="Manage your live organizational structure, department heads, and role titles without disrupting existing employee assignments."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href="/admin">
                <ArrowLeft className="size-4" />
                Back to admin
              </Link>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void reloadAll()}
              disabled={refreshing}
            >
              <RefreshCw
                className={cn("size-3.5", refreshing && "animate-spin")}
              />
              Refresh
            </Button>
          </div>
        }
      />

      {loadError ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-danger/30 bg-danger-soft/40 p-4 text-[12px]"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-danger" />
          <span>{loadError}</span>
        </div>
      ) : null}

      <Tabs defaultValue="departments" className="space-y-4">
        <TabsList className="h-10">
          <TabsTrigger value="departments">
            <Building2 className="size-4" />
            Departments ({departments.length})
          </TabsTrigger>
          <TabsTrigger value="designations">
            <Briefcase className="size-4" />
            Designations ({designations.length})
          </TabsTrigger>
        </TabsList>

        {/* DEPARTMENTS TAB */}
        <TabsContent value="departments" className="mt-0 space-y-4">
          <Card className="p-3 sm:p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-1 flex-wrap items-center gap-2">
                <div className="relative w-full sm:max-w-xs">
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="search"
                    value={deptSearch}
                    onChange={(e) => setDeptSearch(e.target.value)}
                    placeholder="Search departments or heads…"
                    className="h-9 w-full rounded-xl border border-input bg-card/60 pl-9 pr-3 text-[12px] shadow-sm outline-none focus:border-primary/50 focus:ring-4 focus:ring-primary/10"
                  />
                </div>
                <select
                  aria-label="Filter departments by status"
                  className={FILTER_SELECT_CLASS}
                  value={deptStatusFilter}
                  onChange={(e) =>
                    setDeptStatusFilter(
                      e.target.value as "all" | "active" | "inactive",
                    )
                  }
                >
                  <option value="all">All statuses</option>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
              <Button
                type="button"
                variant="gradient"
                size="sm"
                onClick={openCreateDepartment}
              >
                <Plus className="size-4" />
                New department
              </Button>
            </div>
          </Card>

          {filteredDepartments.length === 0 ? (
            <Card className="p-8 text-center">
              <p className="text-[13px] font-semibold">No departments found</p>
              <p className="mt-1 text-[12px] text-muted-foreground">
                Create a department or adjust your search filter.
              </p>
            </Card>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {filteredDepartments.map((dept) => {
                const headName = dept.headProfile
                  ? `${dept.headProfile.firstName} ${dept.headProfile.lastName}`.trim() ||
                    dept.headProfile.email
                  : "Unassigned";

                return (
                  <Card key={dept.id} className="flex flex-col justify-between">
                    <CardContent className="space-y-3 p-4 sm:p-5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="truncate text-[14.5px] font-bold tracking-tight">
                            {dept.name}
                          </h3>
                          <p className="mt-0.5 line-clamp-2 text-[11.5px] text-muted-foreground">
                            {dept.description || "No description provided."}
                          </p>
                        </div>
                        <Badge
                          variant={dept.isActive ? "success" : "muted"}
                          size="sm"
                        >
                          {dept.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </div>

                      <div className="space-y-1.5 rounded-xl border border-border/60 bg-secondary/20 p-3 text-[11.5px]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                            <UserRound className="size-3.5" />
                            Department head
                          </span>
                          <span className="truncate font-semibold text-foreground">
                            {headName}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                            <Users className="size-3.5" />
                            Active employees
                          </span>
                          <span className="font-semibold text-foreground">
                            {dept.employeeCount}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                            <Briefcase className="size-3.5" />
                            Designations
                          </span>
                          <span className="font-semibold text-foreground">
                            {dept.designationCount}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-2 border-t border-border/50 pt-3">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-8 px-2.5 text-[11px]"
                          onClick={() => openEditDepartment(dept)}
                        >
                          <Pencil className="size-3" />
                          Edit
                        </Button>
                        {dept.isActive ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-8 px-2.5 text-[11px] text-danger hover:bg-danger-soft hover:text-danger"
                            onClick={() =>
                              setToggleTarget({
                                kind: "department",
                                item: dept,
                                nextActive: false,
                              })
                            }
                          >
                            <Power className="size-3" />
                            Deactivate
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            variant="soft"
                            size="sm"
                            className="h-8 px-2.5 text-[11px]"
                            onClick={() =>
                              setToggleTarget({
                                kind: "department",
                                item: dept,
                                nextActive: true,
                              })
                            }
                          >
                            <RotateCcw className="size-3" />
                            Reactivate
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* DESIGNATIONS TAB */}
        <TabsContent value="designations" className="mt-0 space-y-4">
          <Card className="p-3 sm:p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-1 flex-wrap items-center gap-2">
                <div className="relative w-full sm:max-w-xs">
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="search"
                    value={desigSearch}
                    onChange={(e) => setDesigSearch(e.target.value)}
                    placeholder="Search designations…"
                    className="h-9 w-full rounded-xl border border-input bg-card/60 pl-9 pr-3 text-[12px] shadow-sm outline-none focus:border-primary/50 focus:ring-4 focus:ring-primary/10"
                  />
                </div>
                <select
                  aria-label="Filter designations by department"
                  className={FILTER_SELECT_CLASS}
                  value={desigDeptFilter}
                  onChange={(e) => setDesigDeptFilter(e.target.value)}
                >
                  <option value="all">All departments</option>
                  <option value="global">Global (no department)</option>
                  {departments.map((dept) => (
                    <option key={dept.id} value={dept.id}>
                      {dept.name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Filter designations by status"
                  className={FILTER_SELECT_CLASS}
                  value={desigStatusFilter}
                  onChange={(e) =>
                    setDesigStatusFilter(
                      e.target.value as "all" | "active" | "inactive",
                    )
                  }
                >
                  <option value="all">All statuses</option>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
              <Button
                type="button"
                variant="gradient"
                size="sm"
                onClick={openCreateDesignation}
              >
                <Plus className="size-4" />
                New designation
              </Button>
            </div>
          </Card>

          {filteredDesignations.length === 0 ? (
            <Card className="p-8 text-center">
              <p className="text-[13px] font-semibold">No designations found</p>
              <p className="mt-1 text-[12px] text-muted-foreground">
                Create a designation or adjust your filters.
              </p>
            </Card>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-border/60 bg-card">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-border/60 bg-secondary/30 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                    <th className="px-4 py-2.5">Designation</th>
                    <th className="px-4 py-2.5">Department</th>
                    <th className="px-4 py-2.5">Employees</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50">
                  {filteredDesignations.map((desig) => (
                    <tr
                      key={desig.id}
                      className="transition-colors hover:bg-secondary/20"
                    >
                      <td className="px-4 py-3">
                        <p className="text-[12.5px] font-semibold text-foreground">
                          {desig.name}
                        </p>
                        {desig.description ? (
                          <p className="text-[11px] text-muted-foreground">
                            {desig.description}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-[12px] font-medium">
                        {desig.departmentName ?? "Global"}
                      </td>
                      <td className="px-4 py-3 text-[12px] font-semibold">
                        {desig.employeeCount}
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={desig.isActive ? "success" : "muted"}
                          size="sm"
                        >
                          {desig.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-8 px-2.5 text-[11px]"
                            onClick={() => openEditDesignation(desig)}
                          >
                            <Pencil className="size-3" />
                            Edit
                          </Button>
                          {desig.isActive ? (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-8 px-2.5 text-[11px] text-danger hover:bg-danger-soft hover:text-danger"
                              onClick={() =>
                                setToggleTarget({
                                  kind: "designation",
                                  item: desig,
                                  nextActive: false,
                                })
                              }
                            >
                              <Power className="size-3" />
                              Deactivate
                            </Button>
                          ) : (
                            <Button
                              type="button"
                              variant="soft"
                              size="sm"
                              className="h-8 px-2.5 text-[11px]"
                              onClick={() =>
                                setToggleTarget({
                                  kind: "designation",
                                  item: desig,
                                  nextActive: true,
                                })
                              }
                            >
                              <RotateCcw className="size-3" />
                              Reactivate
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* CREATE / EDIT DEPARTMENT DIALOG */}
      <Dialog
        open={deptModalOpen}
        onOpenChange={(open) => {
          if (!deptSaving) setDeptModalOpen(open);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingDept ? "Edit department" : "Create department"}
            </DialogTitle>
            <DialogDescription>
              {editingDept
                ? "Renaming a department automatically updates all assigned employees."
                : "Add a new department to your organization directory."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveDepartment} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="deptName">Department name</Label>
              <Input
                id="deptName"
                value={deptForm.name}
                onChange={(e) => {
                  setDeptFormError(null);
                  setDeptForm({ ...deptForm, name: e.target.value });
                }}
                placeholder="e.g. Engineering"
                disabled={deptSaving}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="deptHead">Department head</Label>
              <select
                id="deptHead"
                className={SELECT_CLASS}
                value={deptForm.headProfileId}
                onChange={(e) =>
                  setDeptForm({ ...deptForm, headProfileId: e.target.value })
                }
                disabled={deptSaving}
              >
                <option value="">Unassigned</option>
                {headCandidates.map((candidate) => (
                  <option key={candidate.id} value={candidate.id}>
                    {candidate.name}
                    {candidate.designation ? ` · ${candidate.designation}` : ""}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="deptDesc">Description</Label>
              <Textarea
                id="deptDesc"
                value={deptForm.description}
                onChange={(e) =>
                  setDeptForm({ ...deptForm, description: e.target.value })
                }
                placeholder="Optional summary of this department's focus."
                disabled={deptSaving}
              />
            </div>

            {deptFormError ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-[11.5px] text-destructive"
              >
                <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
                <span>{deptFormError}</span>
              </div>
            ) : null}

            <DialogFooter className="gap-2 sm:gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={deptSaving}
                onClick={() => setDeptModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="gradient"
                size="sm"
                disabled={deptSaving}
              >
                {deptSaving ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : null}
                {deptSaving
                  ? "Saving..."
                  : editingDept
                    ? "Save changes"
                    : "Create department"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* CREATE / EDIT DESIGNATION DIALOG */}
      <Dialog
        open={desigModalOpen}
        onOpenChange={(open) => {
          if (!desigSaving) setDesigModalOpen(open);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingDesig ? "Edit designation" : "Create designation"}
            </DialogTitle>
            <DialogDescription>
              {editingDesig
                ? "Renaming a designation automatically updates all assigned employees."
                : "Create a role title associated with a department or available globally."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveDesignation} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="desigName">Designation name</Label>
              <Input
                id="desigName"
                value={desigForm.name}
                onChange={(e) => {
                  setDesigFormError(null);
                  setDesigForm({ ...desigForm, name: e.target.value });
                }}
                placeholder="e.g. Senior Engineer"
                disabled={desigSaving}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="desigDept">Department</Label>
              <select
                id="desigDept"
                className={SELECT_CLASS}
                value={desigForm.departmentId}
                onChange={(e) => {
                  setDesigFormError(null);
                  setDesigForm({ ...desigForm, departmentId: e.target.value });
                }}
                disabled={desigSaving}
              >
                <option value="">Global (any department)</option>
                {designationDepartmentOptions.map((dept) => (
                  <option key={dept.id} value={dept.id}>
                    {dept.name}
                    {!dept.isActive ? " (Inactive)" : ""}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="desigDesc">Description</Label>
              <Textarea
                id="desigDesc"
                value={desigForm.description}
                onChange={(e) =>
                  setDesigForm({ ...desigForm, description: e.target.value })
                }
                placeholder="Optional role scope or responsibilities."
                disabled={desigSaving}
              />
            </div>

            {desigFormError ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-[11.5px] text-destructive"
              >
                <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
                <span>{desigFormError}</span>
              </div>
            ) : null}

            <DialogFooter className="gap-2 sm:gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={desigSaving}
                onClick={() => setDesigModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="gradient"
                size="sm"
                disabled={desigSaving}
              >
                {desigSaving ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : null}
                {desigSaving
                  ? "Saving..."
                  : editingDesig
                    ? "Save changes"
                    : "Create designation"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* SOFT DEACTIVATE / REACTIVATE CONFIRMATION DIALOG */}
      <Dialog
        open={toggleTarget !== null}
        onOpenChange={(open) => {
          if (!open && !toggleBusy) setToggleTarget(null);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {toggleTarget?.nextActive
                ? `Reactivate ${toggleTarget.kind}?`
                : `Deactivate ${toggleTarget?.kind ?? ""}?`}
            </DialogTitle>
            <DialogDescription>
              {toggleTarget ? (
                toggleTarget.nextActive ? (
                  <>
                    <span className="font-semibold text-foreground">
                      {toggleTarget.item.name}
                    </span>{" "}
                    will be available again for new employee assignments.
                  </>
                ) : (
                  <>
                    <span className="font-semibold text-foreground">
                      {toggleTarget.item.name}
                    </span>{" "}
                    currently has{" "}
                    <span className="font-semibold text-foreground">
                      {toggleTarget.item.employeeCount}{" "}
                      {toggleTarget.item.employeeCount === 1
                        ? "active employee"
                        : "active employees"}
                    </span>
                    {toggleTarget.kind === "department"
                      ? ` and ${toggleTarget.item.designationCount} ${toggleTarget.item.designationCount === 1 ? "designation" : "designations"}`
                      : ""}
                    . Deactivating hides it from new assignments without
                    deleting the record or removing existing employee
                    assignments.
                  </>
                )
              ) : null}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-2 gap-2 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={toggleBusy}
              onClick={() => setToggleTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant={toggleTarget?.nextActive ? "gradient" : "outline"}
              size="sm"
              className={
                !toggleTarget?.nextActive
                  ? "border-danger/30 text-danger hover:bg-danger-soft"
                  : undefined
              }
              disabled={toggleBusy}
              onClick={() => void handleConfirmToggle()}
            >
              {toggleBusy ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : null}
              {toggleBusy
                ? "Updating..."
                : toggleTarget?.nextActive
                  ? "Confirm reactivation"
                  : "Confirm deactivation"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
