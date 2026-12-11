import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border border-transparent px-2.5 py-0.5 text-[11px] font-semibold leading-5 tracking-[0.01em] transition-colors [&_svg]:size-3 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground",
        secondary: "bg-secondary text-secondary-foreground",
        outline: "border-border text-foreground",
        soft: "bg-primary-soft text-primary",
        success: "bg-success-soft text-success dark:text-success",
        warning: "bg-warning-soft text-warning dark:text-warning",
        danger: "bg-danger-soft text-danger dark:text-danger",
        info: "bg-info-soft text-info dark:text-info",
        muted: "bg-muted text-muted-foreground",
        gradient:
          "bg-[linear-gradient(110deg,hsl(var(--primary)),hsl(258_85%_66%))] text-white shadow-sm",
        "outline-muted": "border-border/80 bg-transparent text-muted-foreground",
      },
      size: {
        sm: "px-2 py-0 text-[10px] leading-4",
        default: "",
        lg: "px-3 py-1 text-xs",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, size, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant, size }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
