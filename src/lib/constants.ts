import {
  Bell,
  CalendarClock,
  CalendarDays,
  ClipboardCheck,
  Clock3,
  Fingerprint,
  Globe2,
  Heart,
  Home,
  IdCard,
  LayoutDashboard,
  Lightbulb,
  MapPin,
  Megaphone,
  MessageCircleHeart,
  ScanFace,
  Settings2,
  ShieldCheck,
  Sparkles,
  Trophy,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react";
import type {
  AnnouncementCategory,
  AnnouncementPriority,
  IdeaStatus,
} from "@/types";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  badge?: string;
  description?: string;
}

export const primaryNav: NavItem[] = [
  {
    label: "Workspace",
    href: "/workspace",
    icon: LayoutDashboard,
    description: "Your daily home",
  },
  {
    label: "Team",
    href: "/team",
    icon: Users,
    description: "Who's around",
  },
  {
    label: "Attendance",
    href: "/attendance",
    icon: Clock3,
    description: "Check-ins & hours",
  },
  {
    label: "Leave",
    href: "/leave",
    icon: CalendarDays,
    description: "Time off & balances",
  },
  {
    label: "Challenges",
    href: "/challenges",
    icon: Trophy,
    description: "Points & streaks",
  },
  {
    label: "Innovation Hub",
    href: "/ideas",
    icon: Lightbulb,
    description: "Share ideas",
  },
  {
    label: "Connect",
    href: "/connect",
    icon: MessageCircleHeart,
    description: "News & moments",
  },
];

export const secondaryNav: NavItem[] = [
  {
    label: "Onboarding",
    href: "/onboarding",
    icon: ClipboardCheck,
    description: "Your onboarding checklist",
  },
  {
    label: "Digital ID",
    href: "/digital-id",
    icon: IdCard,
    description: "Your employee card",
  },
  {
    label: "Settings",
    href: "/settings",
    icon: Settings2,
    description: "Preferences",
  },
  {
    label: "Admin",
    href: "/admin",
    icon: ShieldCheck,
    description: "People analytics",
    badge: "Admin",
  },
  {
    label: "Onboarding admin",
    href: "/admin/onboarding",
    icon: UserPlus,
    description: "Hires & checklists",
    badge: "Admin",
  },
  {
    label: "Leave admin",
    href: "/admin/leave",
    icon: CalendarClock,
    description: "Approvals & balances",
    badge: "Admin",
  },
];

export const allNavItems = [...primaryNav, ...secondaryNav];

export function getPageTitle(pathname: string) {
  const item = allNavItems.find(
    (navItem) =>
      pathname === navItem.href || pathname.startsWith(`${navItem.href}/`),
  );
  return item?.label ?? "Workspace";
}

export interface QuickAction {
  id: "check-in" | "idea" | "appreciate" | "leave" | "digital-id" | "announcement";
  label: string;
  description: string;
  icon: LucideIcon;
  href?: string;
  highlight?: boolean;
}

export const quickActions: QuickAction[] = [
  {
    id: "check-in",
    label: "Web check-in",
    description: "Server-timestamped",
    icon: Fingerprint,
    highlight: true,
  },
  {
    id: "idea",
    label: "Share an idea",
    description: "Innovation Hub",
    icon: Lightbulb,
    href: "/ideas",
  },
  {
    id: "appreciate",
    label: "Appreciate a teammate",
    description: "Send a little energy",
    icon: Heart,
  },
  {
    id: "leave",
    label: "Request time off",
    description: "Balances & requests",
    icon: CalendarDays,
    href: "/leave",
  },
  {
    id: "digital-id",
    label: "Show digital ID",
    description: "Tap to present",
    icon: IdCard,
    href: "/digital-id",
  },
  {
    id: "announcement",
    label: "Post announcement",
    description: "Admin only",
    icon: Megaphone,
    href: "/connect",
  },
];

export const verificationMethods: Array<{
  id: "face" | "biometric" | "geo" | "web";
  label: string;
  shortLabel: string;
  description: string;
  icon: LucideIcon;
}> = [
  {
    id: "face",
    label: "Face verification",
    shortLabel: "Face ID",
    description: "Instant, secure",
    icon: ScanFace,
  },
  {
    id: "biometric",
    label: "Biometric",
    shortLabel: "Biometric",
    description: "Device fingerprint",
    icon: Fingerprint,
  },
  {
    id: "geo",
    label: "Location",
    shortLabel: "Location",
    description: "Bengaluru HQ",
    icon: MapPin,
  },
  {
    id: "web",
    label: "Web check-in",
    shortLabel: "Web",
    description: "Browser verified",
    icon: Globe2,
  },
];

export const announcementCategoryMeta: Record<
  AnnouncementCategory,
  { label: string; tone: "primary" | "info" | "warning" | "success" | "danger" }
> = {
  company: { label: "Company", tone: "primary" },
  policy: { label: "Policy", tone: "info" },
  celebration: { label: "Celebration", tone: "warning" },
  product: { label: "Product", tone: "success" },
  urgent: { label: "Urgent", tone: "danger" },
};

export const priorityMeta: Record<
  AnnouncementPriority,
  { label: string; tone: "danger" | "primary" | "muted"; dot: string }
> = {
  high: { label: "High priority", tone: "danger", dot: "bg-danger" },
  normal: { label: "Update", tone: "primary", dot: "bg-primary" },
  low: { label: "FYI", tone: "muted", dot: "bg-muted-foreground/50" },
};

export const ideaStatusMeta: Record<
  IdeaStatus,
  { label: string; tone: "muted" | "warning" | "info" | "primary" | "success" }
> = {
  draft: { label: "Draft", tone: "muted" },
  review: { label: "Under review", tone: "warning" },
  approved: { label: "Approved", tone: "info" },
  building: { label: "Building", tone: "primary" },
  shipped: { label: "Shipped", tone: "success" },
};

export const mobileNavItems = [
  { label: "Home", href: "/workspace", icon: Home },
  { label: "Team", href: "/team", icon: Users },
  { label: "Alerts", href: "#notifications", icon: Bell },
  { label: "Profile", href: "/settings", icon: Settings2 },
];

export const commandMenuGroups = [
  {
    label: "Go to",
    items: allNavItems.map((item) => ({
      label: item.label,
      description: item.description,
      href: item.href,
      icon: item.icon,
    })),
  },
  {
    label: "Quick actions",
    items: [
      {
        label: "Check in now",
        description: "Smart attendance",
        href: "/attendance",
        icon: Clock3,
      },
      {
        label: "Request time off",
        description: "Submit & track leave",
        href: "/leave",
        icon: CalendarDays,
      },
      {
        label: "Browse challenges",
        description: "Earn points",
        href: "/challenges",
        icon: Sparkles,
      },
      {
        label: "See who's online",
        description: "Team presence",
        href: "/team",
        icon: Users,
      },
    ],
  },
];
