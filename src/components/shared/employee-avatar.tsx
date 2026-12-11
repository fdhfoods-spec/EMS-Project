import { cn, avatarGradient, getInitials } from "@/lib/utils";
import type { EmployeeStatus } from "@/types";

const sizeMap = {
  xs: "size-6 text-[9px]",
  sm: "size-8 text-[11px]",
  md: "size-10 text-xs",
  lg: "size-12 text-sm",
  xl: "size-16 text-lg",
  "2xl": "size-24 text-2xl",
  "3xl": "size-32 text-4xl",
} as const;

const statusColor: Record<EmployeeStatus, string> = {
  online: "bg-success",
  away: "bg-warning",
  offline: "bg-muted-foreground/50",
  "on-leave": "bg-info",
};

export interface EmployeeAvatarProps extends React.HTMLAttributes<HTMLDivElement> {
  name: string;
  src?: string | null;
  status?: EmployeeStatus;
  size?: keyof typeof sizeMap;
  ring?: boolean;
  statusPulse?: boolean;
}

export function EmployeeAvatar({
  name,
  src,
  status,
  size = "md",
  ring = false,
  statusPulse = false,
  className,
  ...props
}: EmployeeAvatarProps) {
  return (
    <div className={cn("relative inline-flex shrink-0", className)} {...props}>
      <div
        className={cn(
          "relative flex select-none items-center justify-center rounded-full bg-cover bg-center font-bold tracking-wide text-white",
          "after:absolute after:inset-0 after:rounded-full after:ring-1 after:ring-inset after:ring-white/20",
          ring && "ring-2 ring-card ring-offset-2 ring-offset-card",
          sizeMap[size],
        )}
        style={
          src
            ? { backgroundImage: `url(${src})` }
            : { backgroundImage: avatarGradient(name) }
        }
        aria-hidden={src ? undefined : true}
      >
        {!src ? getInitials(name) : null}
      </div>
      {status ? (
        <span
          className={cn(
            "absolute -bottom-0.5 -right-0.5 rounded-full border-2 border-card",
            statusColor[status],
            size === "xs" || size === "sm" ? "size-2.5" : "size-3",
          )}
        >
          {statusPulse && status === "online" ? (
            <span className="absolute inset-0 animate-ping rounded-full bg-success opacity-60" />
          ) : null}
        </span>
      ) : null}
    </div>
  );
}
