import Link from "next/link";
import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "relative grid size-9 shrink-0 place-items-center overflow-hidden rounded-[13px] bg-[linear-gradient(140deg,hsl(var(--primary)),hsl(258_90%_66%)_55%,hsl(var(--info)))] text-white shadow-[0_8px_20px_-8px_hsl(var(--primary)/0.7)]",
        className,
      )}
      aria-hidden
    >
      <span className="absolute inset-0 bg-[radial-gradient(circle_at_25%_15%,rgba(255,255,255,0.55),transparent_55%)]" />
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className="relative size-[19px]"
        xmlns="http://www.w3.org/2000/svg"
      >
        <circle cx="12" cy="12" r="3.1" fill="currentColor" />
        <ellipse
          cx="12"
          cy="12"
          rx="9.2"
          ry="4.4"
          transform="rotate(-28 12 12)"
          stroke="currentColor"
          strokeWidth="1.6"
          opacity="0.95"
        />
        <circle cx="19.1" cy="7.4" r="1.5" fill="currentColor" />
      </svg>
    </span>
  );
}

export function Logo({
  compact = false,
  href = "/workspace",
  className,
}: {
  compact?: boolean;
  href?: string;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "group flex items-center gap-2.5 rounded-xl outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring/50",
        className,
      )}
    >
      <LogoMark className="transition-transform duration-300 group-hover:rotate-[6deg]" />
      {!compact ? (
        <span className="flex min-w-0 flex-col leading-none">
          <span className="text-[17px] font-bold tracking-tight">Orbit</span>
          <span className="mt-1 text-[9px] font-semibold uppercase tracking-[0.22em] text-muted-foreground">
            Experience OS
          </span>
        </span>
      ) : null}
    </Link>
  );
}
