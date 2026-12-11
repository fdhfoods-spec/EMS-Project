import type { Achievement } from "@/types";
import { daysAgo, hoursAgo } from "@/lib/utils";

export const achievements: Achievement[] = [
  {
    id: "ach-001",
    title: "Streak Keeper",
    description: "Checked in on time 12 days in a row.",
    points: 120,
    icon: "flame",
    unlockedAt: hoursAgo(4),
    isNew: true,
  },
  {
    id: "ach-002",
    title: "Idea Machine",
    description: "Shared 5 ideas in the Innovation Hub.",
    points: 200,
    icon: "sparkles",
    unlockedAt: daysAgo(2),
    isNew: true,
  },
  {
    id: "ach-003",
    title: "Team Player",
    description: "Sent 20 appreciations to teammates.",
    points: 150,
    icon: "heart",
    unlockedAt: daysAgo(6),
  },
  {
    id: "ach-004",
    title: "Sprint Champion",
    description: "Completed every sprint commitment for a month.",
    points: 300,
    icon: "trophy",
    unlockedAt: daysAgo(14),
  },
  {
    id: "ach-005",
    title: "Night Owl",
    description: "Shipped a release after hours.",
    points: 80,
    icon: "zap",
    unlockedAt: null,
  },
];
