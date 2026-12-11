import type { EmployeeStatus } from "@/types";

export interface TeamDirectoryRecord {
  id: string;
  employeeId?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  designation?: string | null;
  department?: string | null;
  role?: "admin" | "manager" | "employee" | string | null;
  status?: EmployeeStatus | null;
  employmentStatus?: string | null;
  location?: string | null;
  workMode?: string | null;
  skills?: string[] | null;
  joinDate?: string | null;
  avatarUrl?: string | null;
}

export interface TeamDirectoryStats {
  totalCount: number;
  departmentCount: number;
  departments: string[];
  uniqueLocations: string[];
  activeCount: number;
}

export function formatTeamMemberName(member: TeamDirectoryRecord): string {
  const full = `${member.firstName?.trim() ?? ""} ${member.lastName?.trim() ?? ""}`.trim();
  return full || "Team member";
}

export function formatTeamMemberFirstName(member: TeamDirectoryRecord): string {
  const first = member.firstName?.trim();
  if (first) return first;
  return formatTeamMemberName(member);
}

export function formatEmployeeId(employeeId?: string | null): string {
  const trimmed = employeeId?.trim();
  return trimmed ? trimmed : "ID pending";
}

export function formatDesignation(designation?: string | null): string {
  const trimmed = designation?.trim();
  return trimmed ? trimmed : "Team member";
}

export function formatDepartment(department?: string | null): string {
  const trimmed = department?.trim();
  return trimmed ? trimmed : "Unassigned";
}

export function formatLocation(location?: string | null): string {
  const trimmed = location?.trim();
  return trimmed ? trimmed : "Location not set";
}

export function formatTeamWorkMode(workMode?: string | null): string {
  const normalized = workMode?.trim().toLowerCase();
  if (!normalized) return "Not specified";

  switch (normalized) {
    case "hybrid":
      return "Hybrid";
    case "remote":
      return "Remote";
    case "office":
    case "in_office":
    case "in-office":
    case "onsite":
    case "on_site":
    case "on-site":
      return "In office";
    default:
      return normalized
        .replace(/[_-]+/g, " ")
        .replace(/\b\w/g, (char) => char.toUpperCase());
  }
}

export function formatTeamEmploymentStatus(
  employmentStatus?: string | null,
): string {
  const normalized = employmentStatus?.trim().toLowerCase();
  if (!normalized) return "Active";

  switch (normalized) {
    case "active":
      return "Active";
    case "on_leave":
    case "on-leave":
      return "On leave";
    case "inactive":
      return "Inactive";
    case "archived":
      return "Archived";
    default:
      return normalized
        .replace(/[_-]+/g, " ")
        .replace(/\b\w/g, (char) => char.toUpperCase());
  }
}

export function formatJoinDate(joinDate?: string | null): string {
  const trimmed = joinDate?.trim();
  if (!trimmed) return "Not specified";
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return trimmed;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(parsed);
}

export function computeTeamStats(
  members: TeamDirectoryRecord[],
): TeamDirectoryStats {
  const departmentSet = new Set<string>();
  const locationSet = new Set<string>();
  let activeCount = 0;

  for (const member of members) {
    const dept = member.department?.trim();
    if (dept && dept.toLowerCase() !== "unassigned") {
      departmentSet.add(dept);
    }

    const loc = member.location?.trim();
    if (loc) {
      locationSet.add(loc);
    }

    const empStatus = member.employmentStatus?.trim().toLowerCase() ?? "active";
    if (empStatus === "active") {
      activeCount += 1;
    }
  }

  const departments = Array.from(departmentSet).sort((a, b) =>
    a.localeCompare(b),
  );
  const uniqueLocations = Array.from(locationSet).sort((a, b) =>
    a.localeCompare(b),
  );

  return {
    totalCount: members.length,
    departmentCount: departments.length,
    departments,
    uniqueLocations,
    activeCount,
  };
}

export function buildDepartmentFilterOptions(
  members: TeamDirectoryRecord[],
): string[] {
  const departmentSet = new Set<string>();
  for (const member of members) {
    const dept = formatDepartment(member.department);
    departmentSet.add(dept);
  }
  const sorted = Array.from(departmentSet).sort((a, b) => a.localeCompare(b));
  return ["All", ...sorted];
}

export function filterTeamMembers(
  members: TeamDirectoryRecord[],
  options: { query: string; department: string },
): TeamDirectoryRecord[] {
  const normalizedQuery = options.query.trim().toLowerCase();
  const selectedDepartment = options.department;

  return members.filter((member) => {
    const memberDept = formatDepartment(member.department);
    const matchesDepartment =
      selectedDepartment === "All" || memberDept === selectedDepartment;

    if (!matchesDepartment) return false;
    if (!normalizedQuery) return true;

    const fullName = formatTeamMemberName(member).toLowerCase();
    const employeeId = (member.employeeId ?? "").toLowerCase();
    const designation = formatDesignation(member.designation).toLowerCase();
    const location = (member.location ?? "").toLowerCase();
    const skills = Array.isArray(member.skills) ? member.skills : [];

    return (
      fullName.includes(normalizedQuery) ||
      employeeId.includes(normalizedQuery) ||
      designation.includes(normalizedQuery) ||
      memberDept.toLowerCase().includes(normalizedQuery) ||
      location.includes(normalizedQuery) ||
      skills.some((skill) => skill.toLowerCase().includes(normalizedQuery))
    );
  });
}

export function canInviteTeammate(role?: string | null): boolean {
  return role === "admin";
}
