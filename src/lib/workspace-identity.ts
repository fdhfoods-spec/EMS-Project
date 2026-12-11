export interface WorkspaceProfileInput {
  firstName?: string | null;
  lastName?: string | null;
  employeeId?: string | null;
  department?: string | null;
  location?: string | null;
  workMode?: string | null;
  employmentStatus?: string | null;
}

export interface WorkspaceIdentity {
  firstName: string;
  lastName: string;
  fullName: string;
  employeeId: string;
  department: string;
  location: string;
  workMode: string;
  avatarStatus: "online" | "away" | "offline";
}

export function formatWorkModeLabel(workMode?: string | null): string {
  const normalized = workMode?.trim().toLowerCase();
  if (!normalized) return "Work mode not set";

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

export function formatLocationLabel(location?: string | null): string {
  const trimmed = location?.trim();
  return trimmed ? trimmed : "Location not set";
}

export function resolveAvatarStatus(
  employmentStatus?: string | null,
): "online" | "away" | "offline" {
  const normalized = employmentStatus?.trim().toLowerCase();
  if (!normalized || normalized === "active") return "online";
  if (normalized === "on_leave" || normalized === "on-leave") return "away";
  return "offline";
}

export function resolveWorkspaceIdentity(
  profile?: WorkspaceProfileInput | null,
): WorkspaceIdentity {
  const firstName = profile?.firstName?.trim() ?? "";
  const lastName = profile?.lastName?.trim() ?? "";
  const fullName = `${firstName} ${lastName}`.trim() || "Workspace member";
  const employeeId = profile?.employeeId?.trim() || "ID pending";
  const department = profile?.department?.trim() || "Department not set";

  return {
    firstName,
    lastName,
    fullName,
    employeeId,
    department,
    location: formatLocationLabel(profile?.location),
    workMode: formatWorkModeLabel(profile?.workMode),
    avatarStatus: resolveAvatarStatus(profile?.employmentStatus),
  };
}

export function formatGreetingHeadline(
  greeting: string,
  firstName?: string | null,
): string {
  const trimmed = firstName?.trim();
  return trimmed ? `${greeting}, ${trimmed}` : greeting;
}

export function formatAttendanceWrapUpHeadline(
  firstName?: string | null,
): string {
  const trimmed = firstName?.trim();
  return trimmed ? `That's a wrap, ${trimmed}.` : "That's a wrap.";
}

export function formatQuickActionCheckInDescription(
  firstName?: string | null,
): string {
  const trimmed = firstName?.trim();
  return trimmed
    ? `Web check-in recorded · Have a brilliant day, ${trimmed}.`
    : "Web check-in recorded · Have a brilliant day.";
}
