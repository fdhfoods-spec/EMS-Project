import type { AppNotification } from "@/types";
import { daysAgo, hoursAgo, minutesAgo } from "@/lib/utils";

export const notifications: AppNotification[] = [
  {
    id: "notif-001",
    type: "challenge",
    title: "You're 2 sessions away",
    description: "Finish the Deep Work Sprint to earn 250 points.",
    timestamp: minutesAgo(12),
    read: false,
    href: "/challenges",
  },
  {
    id: "notif-002",
    type: "announcement",
    title: "Orbit 2.0 launches Friday",
    description: "Ananya shared a new product update in Connect.",
    timestamp: minutesAgo(42),
    read: false,
    actorId: "emp-004",
    href: "/connect",
  },
  {
    id: "notif-003",
    type: "social",
    title: "Aarav appreciated your work",
    description: "“The attendance timer feels ridiculously smooth.”",
    timestamp: hoursAgo(1),
    read: false,
    actorId: "emp-002",
    href: "/connect",
  },
  {
    id: "notif-004",
    type: "idea",
    title: "Your idea got 5 upvotes",
    description: "“Smart standup summaries” is now under review.",
    timestamp: hoursAgo(4),
    read: true,
    href: "/ideas",
  },
  {
    id: "notif-005",
    type: "attendance",
    title: "Timesheet reminder",
    description: "Submit this week's timesheet before Friday, 6 PM.",
    timestamp: daysAgo(1),
    read: true,
    href: "/attendance",
  },
];
