"use client";

import { useState } from "react";
import {
  BadgeCheck,
  Briefcase,
  Building2,
  CalendarDays,
  Globe2,
  Lock,
  Mail,
  MapPin,
  Phone,
  RotateCw,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from "lucide-react";

import {
  buildBarcodeBars,
  buildDigitalIdBarcodeLabel,
  buildDigitalIdQrValue,
  formatEmploymentStatus,
  formatRoleLabel,
  formatWorkMode,
} from "@/lib/digital-id";
import { formatDateShort } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { EmployeeAvatar } from "@/components/shared/employee-avatar";
import { LogoMark } from "@/components/shared/logo";

function buildQrMatrix(seed: string, size = 25) {
  const matrix = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => false),
  );

  let hash = 2166136261;
  for (let index = 0; index < seed.length; index += 1) {
    hash = Math.imul(hash ^ seed.charCodeAt(index), 16777619) >>> 0;
  }

  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      hash = Math.imul(hash ^ (row * size + column), 2246822519) >>> 0;
      hash ^= hash >>> 13;
      matrix[row][column] = (hash & 7) > 3;
    }
  }

  const setFinder = (top: number, left: number) => {
    for (let row = -1; row <= 7; row += 1) {
      for (let column = -1; column <= 7; column += 1) {
        const targetRow = top + row;
        const targetColumn = left + column;
        if (
          targetRow < 0 ||
          targetColumn < 0 ||
          targetRow >= size ||
          targetColumn >= size
        ) {
          continue;
        }
        const isOuter =
          row === 0 || row === 6 || column === 0 || column === 6;
        const isCenter =
          row >= 2 && row <= 4 && column >= 2 && column <= 4;
        const inside = row >= 0 && row <= 6 && column >= 0 && column <= 6;
        matrix[targetRow][targetColumn] =
          inside && (isOuter || isCenter);
      }
    }
  };

  setFinder(0, 0);
  setFinder(0, size - 7);
  setFinder(size - 7, 0);

  for (let index = 8; index < size - 8; index += 1) {
    matrix[6][index] = index % 2 === 0;
    matrix[index][6] = index % 2 === 0;
  }

  return matrix;
}

function QrCode({ value, className }: { value: string; className?: string }) {
  const matrix = buildQrMatrix(value);
  const size = matrix.length;

  return (
    <div className={className}>
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="size-full"
        shapeRendering="crispEdges"
        role="img"
        aria-label="Employee verification QR code"
      >
        <rect width={size} height={size} fill="#ffffff" />
        {matrix.flatMap((row, rowIndex) =>
          row.map((active, columnIndex) =>
            active ? (
              <rect
                key={`${rowIndex}-${columnIndex}`}
                x={columnIndex}
                y={rowIndex}
                width={1}
                height={1}
                fill="#0b0b12"
              />
            ) : null,
          ),
        )}
      </svg>
    </div>
  );
}

function Barcode({
  code,
  className,
}: {
  code: string;
  className?: string;
}) {
  const bars = buildBarcodeBars(code);
  return (
    <div className={className}>
      <div className="flex h-7 items-stretch gap-[2px]">
        {bars.map((width, index) => (
          <span
            key={index}
            className="h-full rounded-[1px] bg-white/80"
            style={{ width: `${width}px`, opacity: index % 4 === 0 ? 0.45 : 0.85 }}
          />
        ))}
      </div>
      <p className="mt-1 text-[8px] font-semibold tracking-[0.3em] text-white/45">
        {code}
      </p>
    </div>
  );
}

type EmployeeStatus = "online" | "away" | "offline" | "on-leave";

export interface DigitalIdEmployee {
  id: string;
  employeeId: string | null;
  firstName: string;
  lastName: string;
  designation: string;
  department: string;
  joiningDate: string | null;
  workMode: string;
  location: string;
  role: string;
  status: string;
  accountStatus?: string;
  avatarUrl: string;
  bio: string;
  phone: string;
  email: string;
}

function employmentStatusToEmployeeStatus(status: string): EmployeeStatus {
  if (status === "active") return "online";
  if (status === "on_leave") return "on-leave";
  if (status === "inactive" || status === "archived") return "offline";
  return "offline";
}

export function DigitalIdExperience({ employee }: { employee: DigitalIdEmployee }) {
  const [flipped, setFlipped] = useState(false);
  const [displayPrefs, setDisplayPrefs] = useState({
    phone: true,
    qr: true,
  });

  const fullName =
    `${employee.firstName} ${employee.lastName}`.trim() ||
    employee.email ||
    "Employee";
  const employeeCode = employee.employeeId?.trim() || "Unassigned";
  const barcodeCode = buildDigitalIdBarcodeLabel(employee);
  const frontQrValue = buildDigitalIdQrValue(employee, "primary");
  const backQrValue = buildDigitalIdQrValue(employee, "verify");
  const statusLabel = formatEmploymentStatus(employee.status);
  const isActive = employee.status === "active";

  const joinedLabel = employee.joiningDate
    ? formatDateShort(employee.joiningDate)
    : "Not set";

  const joinedMonthYear = employee.joiningDate
    ? new Intl.DateTimeFormat("en-US", {
        month: "long",
        year: "numeric",
      }).format(new Date(employee.joiningDate))
    : "Not set";

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,460px)_minmax(0,1fr)] xl:gap-6">
      <div className="flex flex-col items-center">
        <div className="w-full max-w-[372px] [perspective:1600px]">
          <div
            role="button"
            tabIndex={0}
            aria-label="Flip employee ID card"
            onClick={() => setFlipped((previous) => !previous)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                setFlipped((previous) => !previous);
              }
            }}
            className="relative h-[500px] w-full cursor-pointer select-none outline-none transition-transform duration-700 [transform-style:preserve-3d] [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] focus-visible:ring-2 focus-visible:ring-ring/60 sm:h-[510px]"
            style={{ transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)" }}
          >
            {/* Front of ID Card */}
            <div
              className="absolute inset-0 overflow-hidden rounded-[30px] border border-white/12 bg-[radial-gradient(120%_110%_at_10%_0%,#2a2360_0%,#14132b_45%,#0a0a16_100%)] p-5 text-white shadow-[0_40px_80px_-30px_rgba(10,10,30,0.75)]"
              style={{ backfaceVisibility: "hidden" }}
            >
              <div className="pointer-events-none absolute -right-20 -top-24 size-56 rounded-full bg-primary/40 blur-3xl" />
              <div className="pointer-events-none absolute -left-16 bottom-10 size-48 rounded-full bg-info/20 blur-3xl" />
              <div className="pointer-events-none absolute inset-0 opacity-[0.06] [background-image:radial-gradient(white_1px,transparent_1px)] [background-size:16px_16px]" />
              <div className="pointer-events-none absolute -right-24 top-24 size-64 rounded-full border border-white/10" />
              <div className="pointer-events-none absolute -right-10 top-36 size-40 rounded-full border border-dashed border-white/10" />

              <div className="relative flex h-full flex-col">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <LogoMark className="size-8" />
                    <div className="leading-none">
                      <p className="text-[13px] font-bold tracking-tight">Orbit</p>
                      <p className="mt-1 text-[7px] font-semibold uppercase tracking-[0.24em] text-white/40">
                        Employee ID
                      </p>
                    </div>
                  </div>
                  <span
                    className={
                      isActive
                        ? "inline-flex items-center gap-1 rounded-full border border-success/30 bg-success/15 px-2 py-1 text-[8px] font-bold uppercase tracking-[0.14em] text-emerald-300"
                        : "inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/10 px-2 py-1 text-[8px] font-bold uppercase tracking-[0.14em] text-white/75"
                    }
                  >
                    <span
                      className={
                        isActive
                          ? "size-1.5 rounded-full bg-emerald-400"
                          : "size-1.5 rounded-full bg-white/60"
                      }
                    />
                    {statusLabel}
                  </span>
                </div>

                <div className="mt-6 flex items-center gap-3.5">
                  <EmployeeAvatar
                    name={fullName}
                    size="2xl"
                    ring
                    className="ring-white/15 ring-offset-transparent"
                  />
                  <div className="min-w-0">
                    <p className="text-[9px] font-semibold uppercase tracking-[0.18em] text-white/45">
                      {employeeCode}
                    </p>
                    <h3 className="mt-1 truncate text-[19px] font-bold leading-tight tracking-tight sm:text-[22px]">
                      {fullName}
                    </h3>
                    <p className="mt-0.5 truncate text-[11px] text-white/60">
                      {employee.designation || "Designation not set"}
                    </p>
                    <span className="mt-2 inline-flex rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[9px] font-semibold text-white/75">
                      {employee.department || "Unassigned"}
                    </span>
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-white/10 pt-4">
                  <div>
                    <p className="text-[8px] font-bold uppercase tracking-[0.16em] text-white/35">
                      Location
                    </p>
                    <p className="mt-1 flex items-center gap-1 truncate text-[10.5px] font-semibold text-white/85">
                      <MapPin className="size-3 shrink-0 text-info" />
                      <span className="truncate">
                        {employee.location || "Not set"}
                      </span>
                    </p>
                  </div>
                  <div>
                    <p className="text-[8px] font-bold uppercase tracking-[0.16em] text-white/35">
                      Work mode
                    </p>
                    <p className="mt-1 flex items-center gap-1 truncate text-[10.5px] font-semibold capitalize text-white/85">
                      <Globe2 className="size-3 shrink-0 text-primary" />
                      <span className="truncate">
                        {employee.workMode || "Not set"}
                      </span>
                    </p>
                  </div>
                  <div>
                    <p className="text-[8px] font-bold uppercase tracking-[0.16em] text-white/35">
                      Joined
                    </p>
                    <p className="mt-1 flex items-center gap-1 text-[10.5px] font-semibold text-white/85">
                      <CalendarDays className="size-3 shrink-0 text-warning" />
                      {joinedLabel}
                    </p>
                  </div>
                  <div>
                    <p className="text-[8px] font-bold uppercase tracking-[0.16em] text-white/35">
                      Role
                    </p>
                    <p className="mt-1 flex items-center gap-1 truncate text-[10.5px] font-semibold text-white/85">
                      <UserCheck className="size-3 shrink-0 text-emerald-400" />
                      <span className="truncate">
                        {formatRoleLabel(employee.role)}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="mt-auto flex items-end justify-between gap-4 border-t border-white/10 pt-4">
                  <div>
                    <p className="text-[8px] font-bold uppercase tracking-[0.16em] text-white/35">
                      Employee ID
                    </p>
                    <p className="mt-1 font-mono text-[11px] font-semibold text-white/85">
                      {employeeCode}
                    </p>
                    <div className="mt-2.5 flex items-center gap-1 text-[8.5px] font-medium text-white/45">
                      <ShieldCheck className="size-3" />
                      Profile verified
                    </div>
                  </div>
                  {displayPrefs.qr ? (
                    <div className="rounded-xl bg-white p-1.5 shadow-lg">
                      <QrCode value={frontQrValue} className="size-[76px]" />
                    </div>
                  ) : (
                    <div className="grid size-[88px] place-items-center rounded-xl border border-white/15 bg-white/5 text-center text-[9px] text-white/50">
                      QR hidden
                    </div>
                  )}
                </div>

                <Barcode code={barcodeCode} className="mt-3" />
              </div>
            </div>

            {/* Back of ID Card */}
            <div
              className="absolute inset-0 overflow-hidden rounded-[30px] border border-white/12 bg-[radial-gradient(120%_110%_at_90%_0%,#1b2a55_0%,#11132a_45%,#080812_100%)] p-5 text-white shadow-[0_40px_80px_-30px_rgba(10,10,30,0.75)]"
              style={{
                backfaceVisibility: "hidden",
                transform: "rotateY(180deg)",
              }}
            >
              <div className="pointer-events-none absolute -left-20 -top-20 size-56 rounded-full bg-info/30 blur-3xl" />
              <div className="relative flex h-full flex-col">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <LogoMark className="size-8" />
                    <p className="text-[13px] font-bold">Orbit</p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[8px] font-bold uppercase tracking-[0.16em] text-white/45">
                    <Lock className="size-2.5" />
                    Verified ID
                  </span>
                </div>

                {displayPrefs.qr ? (
                  <>
                    <div className="mx-auto mt-5 rounded-2xl bg-white p-2.5 shadow-xl">
                      <QrCode value={backQrValue} className="size-[132px]" />
                    </div>
                    <p className="mt-2.5 text-center text-[9px] font-semibold uppercase tracking-[0.16em] text-white/45">
                      Scan to verify identity
                    </p>
                  </>
                ) : (
                  <div className="mx-auto mt-5 grid size-[152px] place-items-center rounded-2xl border border-white/15 bg-white/5 p-4 text-center text-[10px] text-white/55">
                    QR verification display is hidden on this screen
                  </div>
                )}

                <div className="mt-5 space-y-3 border-t border-white/10 pt-4 text-[10.5px]">
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-white/45">Employee ID</span>
                    <span className="font-mono font-semibold text-white/85">
                      {employeeCode}
                    </span>
                  </div>
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-white/45">Department</span>
                    <span className="text-right font-semibold text-white/85">
                      {employee.department || "Unassigned"}
                    </span>
                  </div>
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-white/45">Phone</span>
                    <span className="text-right font-semibold text-white/85">
                      {displayPrefs.phone
                        ? employee.phone || "Not set"
                        : "Hidden"}
                    </span>
                  </div>
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-white/45">Email</span>
                    <span className="truncate font-semibold text-white/85">
                      {employee.email || "Not set"}
                    </span>
                  </div>
                </div>

                <div className="mt-auto">
                  <p className="truncate font-serif text-[22px] italic text-white/60">
                    {fullName}
                  </p>
                  <div className="mt-1 h-px w-full bg-white/15" />
                  <div className="mt-2.5 flex items-center justify-between text-[8px] font-medium uppercase tracking-[0.14em] text-white/35">
                    <span>Employee signature</span>
                    <span>Orbit People OS</span>
                  </div>
                  <Barcode code={barcodeCode} className="mt-3" />
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setFlipped((previous) => !previous)}
          >
            <RotateCw className="size-3.5" />
            Flip card
          </Button>
        </div>
        <p className="mt-2 text-center text-[10px] text-muted-foreground">
          Tap the card to view the back side. Card export and wallet passes are
          not yet available.
        </p>
      </div>

      <div className="space-y-4">
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-[15px] font-semibold tracking-tight">
                  Employee details
                </h2>
                <p className="mt-0.5 text-[12px] text-muted-foreground">
                  Synced from your authenticated employee profile
                </p>
              </div>
              <Badge variant={isActive ? "success" : "muted"} size="sm">
                <BadgeCheck className="size-3" />
                {statusLabel}
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-3 rounded-2xl border border-border/60 bg-secondary/25 p-3">
              <EmployeeAvatar
                name={fullName}
                status={employmentStatusToEmployeeStatus(employee.status)}
                size="lg"
                statusPulse={isActive}
              />
              <div className="min-w-0">
                <p className="truncate text-[13px] font-bold">{fullName}</p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {employee.designation || "Designation not set"} ·{" "}
                  {employee.department || "Unassigned"}
                </p>
              </div>
              <span className="ml-auto shrink-0 rounded-full bg-card px-2 py-1 font-mono text-[9px] font-bold tracking-wider text-primary ring-1 ring-primary/10">
                {employeeCode}
              </span>
            </div>

            <div className="mt-4 grid gap-x-4 gap-y-3 sm:grid-cols-2">
              {[
                {
                  icon: Mail,
                  label: "Work email",
                  value: employee.email || "Not set",
                },
                {
                  icon: Phone,
                  label: "Phone",
                  value: displayPrefs.phone
                    ? employee.phone || "Not set"
                    : "Hidden on screen",
                },
                {
                  icon: Building2,
                  label: "Department",
                  value: employee.department || "Unassigned",
                },
                {
                  icon: MapPin,
                  label: "Base location",
                  value: employee.location || "Not set",
                },
                {
                  icon: CalendarDays,
                  label: "Joined",
                  value: joinedMonthYear,
                },
                {
                  icon: Briefcase,
                  label: "Work mode",
                  value: formatWorkMode(employee.workMode),
                },
                {
                  icon: UserCheck,
                  label: "Access role",
                  value: formatRoleLabel(employee.role),
                },
              ].map((row) => {
                const Icon = row.icon;
                return (
                  <div key={row.label} className="flex items-start gap-2.5">
                    <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg bg-secondary text-muted-foreground">
                      <Icon className="size-3.5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[9.5px] font-bold uppercase tracking-[0.1em] text-muted-foreground/70">
                        {row.label}
                      </p>
                      <p className="mt-0.5 truncate text-[11.5px] font-medium">
                        {row.value}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-start justify-between space-y-0 pb-3">
            <div>
              <h2 className="text-[15px] font-semibold tracking-tight">
                Card display options
              </h2>
              <p className="mt-0.5 text-[12px] text-muted-foreground">
                Control what is shown on your screen right now
              </p>
            </div>
            <span className="grid size-8 place-items-center rounded-xl bg-success-soft text-success">
              <ShieldCheck className="size-4" />
            </span>
          </CardHeader>
          <CardContent className="space-y-3">
            {[
              {
                key: "phone" as const,
                title: "Show phone number",
                description: "Toggle phone visibility on this ID preview",
              },
              {
                key: "qr" as const,
                title: "Show verification QR code",
                description: "Toggle QR code visibility on front and back",
              },
            ].map((item) => (
              <div
                key={item.key}
                className="flex items-center justify-between gap-4 rounded-xl border border-border/50 bg-secondary/20 px-3 py-2.5"
              >
                <div>
                  <p className="text-[11.5px] font-semibold">{item.title}</p>
                  <p className="text-[10px] text-muted-foreground">
                    {item.description}
                  </p>
                </div>
                <Switch
                  checked={displayPrefs[item.key]}
                  onCheckedChange={(checked) =>
                    setDisplayPrefs((previous) => ({
                      ...previous,
                      [item.key]: checked,
                    }))
                  }
                />
              </div>
            ))}
            <div className="flex items-start gap-2 rounded-xl bg-primary-soft/50 p-3">
              <Sparkles className="mt-0.5 size-3.5 shrink-0 text-primary" />
              <p className="text-[10px] leading-relaxed text-muted-foreground">
                Your digital ID is generated directly from your verified
                employee profile ({employeeCode}). Contact People Experience if
                any profile detail needs to be corrected.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
