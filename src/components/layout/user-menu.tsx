"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BadgeCheck,
  ChevronDown,
  IdCard,
  LogOut,
  Settings2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { EmployeeAvatar } from "@/components/shared/employee-avatar";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { AppAuth } from "@/components/layout/types";

export function UserMenu({
  collapsed = false,
  auth,
}: {
  collapsed?: boolean;
  auth: AppAuth;
}) {
  const router = useRouter();
  const name =
    auth
      ? `${auth.profile.firstName} ${auth.profile.lastName}`.trim() ||
        auth.profile.email ||
        "User"
      : "Demo user";
  const email = auth?.profile.email ?? "demo@orbit.local";
  const designation = auth?.profile.designation ?? "Workspace member";
  const employeeId = auth?.profile.employeeId ?? "DEMO";
  const department = auth?.profile.department ?? "Workspace";
  const isAdmin = auth?.role === "admin";

  const signOut = async () => {
    if (!isSupabaseConfigured()) {
      router.push("/login");
      router.refresh();
      return;
    }
    try {
      const supabase = createSupabaseBrowserClient();
      await supabase.auth.signOut();
      router.push("/login");
      router.refresh();
    } catch {
      toast.error("Could not sign out. Please try again.");
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={cn(
            "group flex items-center gap-2.5 rounded-full border border-transparent p-1 pr-1.5 outline-none transition-colors hover:border-border/70 hover:bg-secondary/70 focus-visible:ring-2 focus-visible:ring-ring/50",
            collapsed && "pr-1",
          )}
          aria-label="Open profile menu"
        >
          <EmployeeAvatar name={name} status="online" size="sm" statusPulse />
          {!collapsed ? (
            <>
              <span className="hidden min-w-0 flex-col items-start leading-tight xl:flex">
                <span className="truncate text-[12px] font-bold">{name}</span>
                <span className="truncate text-[10px] text-muted-foreground">
                  {designation}
                </span>
              </span>
              <ChevronDown className="size-3.5 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
            </>
          ) : null}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="normal-case tracking-normal">
          <div className="flex items-center gap-3 py-1">
            <EmployeeAvatar name={name} status="online" size="md" />
            <div className="min-w-0">
              <p className="truncate text-[13px] font-bold text-foreground">{name}</p>
              <p className="truncate text-[11px] font-normal text-muted-foreground">
                {email}
              </p>
            </div>
          </div>
        </DropdownMenuLabel>
        <div className="flex items-center gap-1.5 px-2.5 pb-2">
          <Badge variant="soft" size="sm">
            <BadgeCheck className="size-3" />
            {employeeId}
          </Badge>
          <Badge variant="secondary" size="sm">
            {department}
          </Badge>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/settings">
            <Settings2 />
            My profile
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/digital-id">
            <IdCard />
            Digital ID
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/challenges">
            <Sparkles />
            Achievements
          </Link>
        </DropdownMenuItem>
        {isAdmin ? (
          <DropdownMenuItem asChild>
            <Link href="/admin">
              <ShieldCheck />
              Admin console
            </Link>
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={(event) => {
            event.preventDefault();
            void signOut();
          }}
          className="text-danger focus:bg-danger-soft focus:text-danger [&_svg]:text-danger"
        >
          <LogOut />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
