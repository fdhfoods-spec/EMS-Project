"use client";

import { ThemeProvider } from "next-themes";
import { Toaster } from "sonner";

import { AttendanceProvider } from "@/hooks/use-attendance";
import { NotificationsProvider } from "@/hooks/use-notifications";
import { OnboardingProvider } from "@/hooks/use-onboarding";
import { TooltipProvider } from "@/components/ui/tooltip";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      <AttendanceProvider>
        <NotificationsProvider>
          <OnboardingProvider>
            <TooltipProvider delayDuration={200}>
              {children}
              <Toaster
                position="top-right"
                offset={16}
                toastOptions={{
                  classNames: {
                    toast:
                      "!rounded-2xl !border-border/70 !bg-card/95 !text-foreground !shadow-lifted !backdrop-blur-xl",
                    title: "!text-sm !font-semibold",
                    description: "!text-[13px] !text-muted-foreground",
                    actionButton:
                      "!bg-primary !text-primary-foreground !rounded-lg",
                  },
                }}
              />
            </TooltipProvider>
          </OnboardingProvider>
        </NotificationsProvider>
      </AttendanceProvider>
    </ThemeProvider>
  );
}
