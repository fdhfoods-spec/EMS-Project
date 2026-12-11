import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";

const toneMap = {
  primary: "bg-primary-soft text-primary",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger",
  info: "bg-info-soft text-info",
  muted: "bg-secondary text-muted-foreground",
} as const;

export function StatCard({
  icon,
  label,
  value,
  description,
  tone = "primary",
  trailing,
  className,
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
  description?: string;
  tone?: keyof typeof toneMap;
  trailing?: React.ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn("relative overflow-hidden p-4 sm:p-5", className)}>
      <div className="flex items-start justify-between gap-2">
        <span className={cn("grid size-9 place-items-center rounded-xl", toneMap[tone])}>
          {icon}
        </span>
        {trailing}
      </div>
      <p className="mt-3.5 text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
        {label}
      </p>
      <p className="mt-0.5 text-[23px] font-bold leading-tight tracking-[-0.02em]">
        {value}
      </p>
      {description ? (
        <p className="mt-1 text-[11px] leading-snug text-muted-foreground">
          {description}
        </p>
      ) : null}
    </Card>
  );
}
