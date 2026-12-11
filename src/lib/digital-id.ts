export function buildDigitalIdQrValue(
  employee: { id: string; employeeId: string | null },
  variant: "primary" | "verify" = "primary",
): string {
  const code = (employee.employeeId?.trim() || employee.id).toLowerCase();
  return variant === "verify"
    ? `orbit:id:${code}:${employee.id}:verify`
    : `orbit:id:${code}:${employee.id}`;
}

export function buildDigitalIdBarcodeLabel(employee: {
  id: string;
  employeeId: string | null;
}): string {
  const code = employee.employeeId?.trim();
  if (code) return `ORBIT-${code.toUpperCase()}`;
  return `ORBIT-${employee.id.slice(0, 8).toUpperCase()}`;
}

export function buildBarcodeBars(seed: string): number[] {
  const bars: number[] = [];
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash = Math.imul(hash ^ seed.charCodeAt(i), 16777619) >>> 0;
  }
  for (let i = 0; i < 24; i += 1) {
    hash = Math.imul(hash ^ (i + 1), 2246822519) >>> 0;
    hash ^= hash >>> 13;
    bars.push((hash % 4) + 1);
  }
  return bars;
}

export function formatEmploymentStatus(status: string): string {
  switch (status) {
    case "active":
      return "Active";
    case "on_leave":
      return "On leave";
    case "inactive":
      return "Inactive";
    case "archived":
      return "Archived";
    default:
      return status || "Active";
  }
}

export function formatRoleLabel(role: string): string {
  switch (role.toLowerCase()) {
    case "admin":
      return "Administrator";
    case "manager":
      return "Manager";
    case "employee":
      return "Employee";
    default:
      return role || "Employee";
  }
}

export function formatWorkMode(workMode: string): string {
  switch (workMode.toLowerCase()) {
    case "office":
      return "On-site (Office)";
    case "remote":
      return "Remote";
    case "hybrid":
      return "Hybrid";
    default:
      return workMode || "Not set";
  }
}
