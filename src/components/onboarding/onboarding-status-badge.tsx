import { cn } from "@/lib/utils";
import {
  getOnboardingStatusMeta,
  getStatusToneVariant,
} from "@/lib/onboarding";
import type { OnboardingStatus } from "@/types/onboarding";
import { Badge, type BadgeProps } from "@/components/ui/badge";

export function OnboardingStatusBadge({
  status,
  size = "default",
  withDot = false,
  className,
}: {
  status: OnboardingStatus;
  size?: BadgeProps["size"];
  withDot?: boolean;
  className?: string;
}) {
  const meta = getOnboardingStatusMeta(status);

  return (
    <Badge
      variant={getStatusToneVariant(meta.tone)}
      size={size}
      className={className}
    >
      {withDot ? (
        <span className={cn("size-1.5 rounded-full", meta.dot)} />
      ) : null}
      {meta.label}
    </Badge>
  );
}
