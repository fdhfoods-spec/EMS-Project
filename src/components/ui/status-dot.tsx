import { cn } from "@/lib/utils";

const toneMap = {
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
  info: "bg-info",
  primary: "bg-primary",
  muted: "bg-muted-foreground/50",
} as const;

export type StatusTone = keyof typeof toneMap;

export function StatusDot({
  tone = "success",
  pulse = false,
  className,
}: {
  tone?: StatusTone;
  pulse?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "relative inline-flex size-2 shrink-0 rounded-full",
        toneMap[tone],
        className,
      )}
    >
      {pulse ? (
        <span
          className={cn(
            "absolute inset-0 animate-ping rounded-full opacity-60",
            toneMap[tone],
          )}
        />
      ) : null}
    </span>
  );
}
