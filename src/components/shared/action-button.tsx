"use client";

import { toast } from "sonner";

import { Button, type ButtonProps } from "@/components/ui/button";

export function ActionButton({
  message,
  description,
  children,
  ...props
}: ButtonProps & { message: string; description?: string }) {
  return (
    <Button
      {...props}
      onClick={(event) => {
        props.onClick?.(event);
        toast(message, { description });
      }}
    >
      {children}
    </Button>
  );
}