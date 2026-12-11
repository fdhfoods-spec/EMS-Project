import type { ActivityItem } from "@/types";
import { minutesAgo, hoursAgo, daysAgo, todayAt } from "@/lib/utils";

export const activityFeed: ActivityItem[] = [
  {
    id: "act-001",
    type: "task",
    title: "Merged “feat: live attendance timer”",
    description: "Pull request #482 · orbit/web",
    timestamp: minutesAgo(18),
    href: "/workspace",
  },
  {
    id: "act-002",
    type: "social",
    title: "Appreciated Aarav for the design system polish",
    description: "“The new tokens made shipping so much faster.”",
    timestamp: minutesAgo(52),
    actorId: "emp-001",
    href: "/connect",
  },
  {
    id: "act-003",
    type: "idea",
    title: "Submitted an idea to the Innovation Hub",
    description: "“Smart standup summaries with AI.”",
    timestamp: hoursAgo(2),
    actorId: "emp-001",
    href: "/ideas",
  },
  {
    id: "act-004",
    type: "meeting",
    title: "Weekly product sync",
    description: "45 min · 5 teammates · Notes saved",
    timestamp: hoursAgo(3),
    href: "/team",
  },
  {
    id: "act-005",
    type: "attendance",
    title: "Checked in with Face ID",
    description: "On time · Hybrid · Bengaluru office",
    timestamp: todayAt(9, 12).toISOString(),
    actorId: "emp-001",
    href: "/attendance",
  },
  {
    id: "act-006",
    type: "achievement",
    title: "Unlocked “Streak Keeper”",
    description: "12 days of on-time check-ins · +120 pts",
    timestamp: daysAgo(1),
    actorId: "emp-001",
    href: "/challenges",
  },
];
