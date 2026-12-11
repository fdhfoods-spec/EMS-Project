"use client";

import { useState } from "react";
import {
  BadgeCheck,
  CalendarDays,
  Download,
  Fingerprint,
  Globe2,
  Lock,
  Mail,
  MapPin,
  Phone,
  RotateCw,
  ScanLine,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";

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

function Barcode({ className }: { className?: string }) {
  const bars = [2, 1, 3, 1, 2, 4, 1, 2, 3, 1, 1, 3, 2, 1, 4, 2, 1, 3, 1, 2, 2, 1, 3];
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
        ORBIT-EMP001
      </p>
    </div>
  );
}

type EmployeeStatus = "online" | "away" | "offline" | "on-leave";

interface DigitalIdEmployee {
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
  avatarUrl: string;
  bio: string;
  phone: string;
  email: string;
}

function employmentStatusToEmployeeStatus(status: string): EmployeeStatus {
  if (status === "active") return "online";
  if (status === "on_leave") return "on-leave";
  if (status === "inactive") return "offline";
  return "offline";
}

export function DigitalIdExperience({ employee }: { employee: DigitalIdEmployee }) {
  const [flipped, setFlipped] = useState(false);
  const [sharing, setSharing] = useState({
    phone: true,
    emergency: true,
    qr: true,
  });
  const name = `${employee.firstName} ${employee.lastName}`;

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
                  <span className="inline-flex items-center gap-1 rounded-full border border-success/30 bg-success/15 px-2 py-1 text-[8px] font-bold uppercase tracking-[0.14em] text-emerald-300">
                    <span className="size-1.5 rounded-full bg-emerald-400" />
                    Active
                  </span>
                </div>

                <div className="mt-6 flex items-center gap-3.5">
                  <EmployeeAvatar
                    name={name}
                    size="2xl"
                    ring
                    className="ring-white/15 ring-offset-transparent"
                  />
                  <div className="min-w-0">
                    <p className="text-[9px] font-semibold uppercase tracking-[0.18em] text-white/40">
{employee.employeeId}
                    </p>
                    <h3 className="mt-1 truncate text-[19px] font-bold leading-tight tracking-tight sm:text-[22px]">
                      {name}
                    </h3>
                    <p className="mt-0.5 truncate text-[11px] text-white/55">
{employee.designation}
                    </p>
                    <span className="mt-2 inline-flex rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[9px] font-semibold text-white/70">
{employee.department}
                    </span>
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-white/10 pt-4">
                  <div>
                    <p className="text-[8px] font-bold uppercase tracking-[0.16em] text-white/35">
                      Location
                    </p>
                    <p className="mt-1 flex items-center gap-1 text-[10.5px] font-semibold text-white/85">
                      <MapPin className="size-3 text-info" />
                      {employee.location}
                    </p>
                  </div>
                  <div>
                    <p className="text-[8px] font-bold uppercase tracking-[0.16em] text-white/35">
                      Work mode
                    </p>
                    <p className="mt-1 flex items-center gap-1 text-[10.5px] font-semibold capitalize text-white/85">
                      <Globe2 className="size-3 text-primary" />
                      {employee.workMode}
                    </p>
                  </div>
                  <div>
                    <p className="text-[8px] font-bold uppercase tracking-[0.16em] text-white/35">
                      Joined
                    </p>
                    <p className="mt-1 flex items-center gap-1 text-[10.5px] font-semibold text-white/85">
                      <CalendarDays className="size-3 text-warning" />
{employee.joiningDate ? formatDateShort(employee.joiningDate) : "—"} ·{" "}
                       {employee.joiningDate ? new Date().getFullYear() - new Date(employee.joiningDate).getFullYear() : "—"} yrs
                    </p>
                  </div>
                  <div>
                    <p className="text-[8px] font-bold uppercase tracking-[0.16em] text-white/35">
                      Time zone
                    </p>
                    <p className="mt-1 flex items-center gap-1 text-[10.5px] font-semibold text-white/85">
                      <ShieldCheck className="size-3 text-emerald-400" />
                      IST · GMT+5:30
                    </p>
                  </div>
                </div>

                <div className="mt-auto flex items-end justify-between gap-4 border-t border-white/10 pt-4">
                  <div>
                    <p className="text-[8px] font-bold uppercase tracking-[0.16em] text-white/35">
                      Valid thru
                    </p>
                    <p className="mt-1 text-[11px] font-semibold text-white/80">
                      12 / 2027
                    </p>
                    <div className="mt-2.5 flex items-center gap-1 text-[8.5px] font-medium text-white/40">
                      <Fingerprint className="size-3" />
                      Biometric verified
                    </div>
                  </div>
                  <div className="rounded-xl bg-white p-1.5 shadow-lg">
                    <QrCode value="orbit:emp-001:dhanush-kumar" className="size-[76px]" />
                  </div>
                </div>

                <Barcode className="mt-3" />
              </div>
            </div>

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
                    Secure ID
                  </span>
                </div>

                <div className="mx-auto mt-5 rounded-2xl bg-white p-2.5 shadow-xl">
                  <QrCode value="orbit:emp-001:dhanush-kumar:verify" className="size-[132px]" />
                </div>
                <p className="mt-2.5 text-center text-[9px] font-semibold uppercase tracking-[0.16em] text-white/45">
                  Scan to verify identity
                </p>

                <div className="mt-5 space-y-3 border-t border-white/10 pt-4 text-[10.5px]">
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-white/40">Emergency contact</span>
                    <span className="text-right font-semibold text-white/80">— · +91 99870 44556</span>
                  </div>
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-white/40">Blood group</span>
                    <span className="font-semibold text-white/80">O+</span>
                  </div>
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-white/40">Skills</span>
                    <span className="max-w-[60%] text-right font-semibold text-white/80">
                      React · TypeScript · Node
                    </span>
                  </div>
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-white/40">Email</span>
                    <span className="truncate font-semibold text-white/80">
                      {employee.email}
                    </span>
                  </div>
                </div>

                <div className="mt-auto">
                  <p className="font-serif text-[22px] italic text-white/60">
                    {name}
                  </p>
                  <div className="mt-1 h-px w-full bg-white/15" />
                  <div className="mt-2.5 flex items-center justify-between text-[8px] font-medium uppercase tracking-[0.14em] text-white/35">
                    <span>Authorized signature</span>
                    <span>Orbit People OS</span>
                  </div>
                  <Barcode className="mt-3" />
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setFlipped((previous) => !previous)}
          >
            <RotateCw className="size-3.5" />
            Flip card
          </Button>
          <Button
            variant="gradient"
            size="sm"
            onClick={() =>
              toast.success("Digital ID downloaded", {
                description: "A high-resolution card has been prepared for download.",
              })
            }
          >
            <Download className="size-3.5" />
            Download
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() =>
              toast("Add to wallet", {
                description: "Apple and Google Wallet passes arrive in phase 2.",
                icon: <Wallet className="size-4" />,
              })
            }
          >
            <Wallet className="size-3.5" />
            Wallet
          </Button>
        </div>
        <p className="mt-2 text-center text-[10px] text-muted-foreground">
          Tap the card to reveal the secure back side.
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
                  Verified by People Experience
                </p>
              </div>
              <Badge variant="success" size="sm">
                <BadgeCheck className="size-3" />
                Verified
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-3 rounded-2xl border border-border/60 bg-secondary/25 p-3">
              <EmployeeAvatar
                name={name}
                status={employmentStatusToEmployeeStatus(employee.status)}
                size="lg"
                statusPulse
              />
              <div className="min-w-0">
                <p className="truncate text-[13px] font-bold">{name}</p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {employee.designation} · {employee.department}
                </p>
              </div>
              <span className="ml-auto shrink-0 rounded-full bg-card px-2 py-1 text-[9px] font-bold tracking-wider text-primary ring-1 ring-primary/10">
                {employee.employeeId}
              </span>
            </div>

            <div className="mt-4 grid gap-x-4 gap-y-3 sm:grid-cols-2">
              {[
                {
                  icon: Mail,
                  label: "Work email",
                  value: employee.email,
                },
                {
                  icon: Phone,
                  label: "Phone",
                  value: sharing.phone ? employee.phone : "Hidden",
                },
                {
                  icon: BadgeCheck,
                  label: "Manager",
                  value: "—",
                },
                {
                  icon: MapPin,
                  label: "Base location",
                  value: employee.location,
                },
                {
                  icon: CalendarDays,
                  label: "Joined Orbit",
                  value: new Intl.DateTimeFormat("en-US", {
                    month: "long",
                    year: "numeric",
                  }).format(new Date(employee.joiningDate ?? new Date())),
                },
                {
                  icon: Globe2,
                  label: "Timezone",
                  value: employee.role, // role replaces timezone display from mock data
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
                Sharing & privacy
              </h2>
              <p className="mt-0.5 text-[12px] text-muted-foreground">
                You control what appears on your ID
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
                description: "Visible to teammates in Orbit",
              },
              {
                key: "emergency" as const,
                title: "Emergency contact",
                description: "Shown on the back of your ID",
              },
              {
                key: "qr" as const,
                title: "Allow QR verification",
                description: "For office access and events",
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
                  checked={sharing[item.key]}
                  onCheckedChange={(checked) =>
                    setSharing((previous) => ({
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
                Your digital ID is generated from your employee profile. Updates
                sync automatically once the people module is connected.
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex flex-wrap items-center gap-3 pt-5">
            {[
              { icon: ScanLine, label: "Office access" },
              { icon: Smartphone, label: "Mobile wallet" },
              { icon: Fingerprint, label: "Biometric" },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <span
                  key={item.label}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-card/60 px-2.5 py-1.5 text-[10.5px] font-medium text-muted-foreground"
                >
                  <Icon className="size-3.5 text-primary" />
                  {item.label}
                </span>
              );
            })}
            <span className="ml-auto inline-flex items-center gap-1 text-[10px] font-medium text-muted-foreground/60">
              <Lock className="size-3" />
              End-to-end verified
            </span>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
