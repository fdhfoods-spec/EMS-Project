"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { IdCard, Sparkles } from "lucide-react";

import { workspaceStats } from "@/lib/mock-data/workspace";
import {
  formatGreetingHeadline,
  type WorkspaceIdentity,
} from "@/lib/workspace-identity";
import { formatDateLong, getGreeting } from "@/lib/utils";
import { EmployeeAvatar } from "@/components/shared/employee-avatar";
import { Button } from "@/components/ui/button";

export function GreetingHeader({
  identity,
}: {
  identity: WorkspaceIdentity;
}) {
  const now = new Date();
  const greeting = getGreeting(now);

  return (
    <header className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
      <div className="flex min-w-0 items-start gap-3.5 sm:gap-4">
        <EmployeeAvatar
          name={identity.fullName}
          status={identity.avatarStatus}
          statusPulse
          size="xl"
          ring
          className="mt-0.5 hidden sm:inline-flex"
        />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            <span>{formatDateLong(now)}</span>
            <span className="size-1 rounded-full bg-muted-foreground/30" />
            <span>{identity.employeeId}</span>
            <span className="size-1 rounded-full bg-muted-foreground/30" />
            <span className="text-primary">{identity.department}</span>
            <span className="hidden items-center gap-1 text-muted-foreground/70 sm:inline-flex">
              <span className="size-1 rounded-full bg-muted-foreground/30" />
              {identity.workMode}
            </span>
          </div>
          <h1 className="mt-1.5 text-[26px] font-bold leading-[1.12] tracking-[-0.035em] sm:text-[33px]">
            <span suppressHydrationWarning>
              {formatGreetingHeadline(greeting, identity.firstName)}
            </span>{" "}
            <motion.span
              className="inline-block origin-[70%_80%]"
              animate={{ rotate: [0, 18, -8, 16, 0] }}
              transition={{
                duration: 1.6,
                repeat: Infinity,
                repeatDelay: 4,
                ease: "easeInOut",
              }}
              aria-hidden
            >
              👋
            </motion.span>
          </h1>
          <p className="mt-1 text-[13.5px] text-muted-foreground sm:text-sm">
            Ready to make an impact today?
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2 pl-[0px] sm:pl-[68px] md:pl-0">
        <Button
          asChild
          variant="outline"
          size="sm"
          className="h-9 rounded-full bg-card/60"
        >
          <Link href="/digital-id">
            <IdCard className="size-4 text-muted-foreground" />
            Digital ID
          </Link>
        </Button>
        <Button
          asChild
          variant="soft"
          size="sm"
          className="h-9 rounded-full border border-primary/10"
        >
          <Link href="/challenges">
            <Sparkles className="size-4 text-warning" />
            <span className="number-tabular">
              {workspaceStats.achievementPoints.toLocaleString()}
            </span>
            <span className="font-medium text-primary/70">pts</span>
          </Link>
        </Button>
      </div>
    </header>
  );
}
