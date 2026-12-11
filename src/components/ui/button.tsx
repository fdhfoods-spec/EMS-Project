"use client";

import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "relative inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-all duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98] [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-soft hover:bg-primary/90 hover:shadow-glow",
        gradient:
          "bg-[linear-gradient(110deg,hsl(var(--primary)),hsl(258_85%_64%),hsl(var(--info)))] bg-[length:200%_100%] bg-left text-white shadow-glow transition-[background-position,transform,box-shadow] duration-500 hover:bg-right hover:shadow-[0_18px_40px_-14px_hsl(var(--primary)/0.6)]",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-secondary/70",
        outline:
          "border border-border bg-card/40 text-foreground backdrop-blur hover:border-border hover:bg-secondary/80",
        ghost:
          "text-muted-foreground hover:bg-secondary hover:text-foreground",
        soft: "bg-primary-soft text-primary hover:bg-primary/15",
        destructive:
          "bg-danger text-danger-foreground shadow-soft hover:bg-danger/90",
        success:
          "bg-success text-success-foreground shadow-soft hover:bg-success/90",
        white: "bg-white text-slate-900 shadow-soft hover:bg-white/90",
        link: "text-primary underline-offset-4 hover:underline active:scale-100",
      },
      size: {
        sm: "h-9 px-3.5 text-[13px]",
        default: "h-10 px-5",
        lg: "h-12 px-6 text-[15px]",
        xl: "h-14 px-8 text-base rounded-2xl",
        icon: "size-10",
        "icon-sm": "size-9",
        "icon-xs": "size-7 rounded-lg",
        pill: "h-9 rounded-full px-4 text-[13px]",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    { className, variant, size, asChild = false, loading = false, children, disabled, ...props },
    ref,
  ) => {
    if (asChild) {
      return (
        <Slot
          className={cn(buttonVariants({ variant, size, className }))}
          ref={ref}
          {...props}
        >
          {children}
        </Slot>
      );
    }

    return (
      <button
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        disabled={disabled || loading}
        {...props}
      >
        {loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
        {children}
      </button>
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
