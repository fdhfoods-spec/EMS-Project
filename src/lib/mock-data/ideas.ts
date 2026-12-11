import type { Idea } from "@/types";
import { daysAgo, hoursAgo, minutesAgo } from "@/lib/utils";

export const ideas: Idea[] = [
  {
    id: "idea-001",
    title: "AI standup summaries",
    description:
      "Generate a crisp daily standup summary from task updates so the team can spend sync time on decisions, not status.",
    category: "AI & Automation",
    status: "review",
    votes: 34,
    comments: 12,
    authorId: "emp-001",
    createdAt: hoursAgo(2),
    tags: ["AI", "Productivity"],
    impact: "high",
  },
  {
    id: "idea-002",
    title: "Focus Friday playlist",
    description:
      "A shared, mood-based playlist curated by the team for deep work Fridays.",
    category: "Culture",
    status: "approved",
    votes: 21,
    comments: 8,
    authorId: "emp-008",
    createdAt: daysAgo(1),
    tags: ["Culture", "Fun"],
    impact: "low",
  },
  {
    id: "idea-003",
    title: "Internal skills marketplace",
    description:
      "Let teammates offer 30-minute skill swaps — design reviews, SQL help, public speaking practice.",
    category: "Learning",
    status: "building",
    votes: 47,
    comments: 19,
    authorId: "emp-002",
    createdAt: daysAgo(3),
    tags: ["Learning", "Community"],
    impact: "high",
  },
  {
    id: "idea-004",
    title: "Customer call shadowing week",
    description:
      "Pair every engineer with one customer call per quarter to build product empathy.",
    category: "Process",
    status: "shipped",
    votes: 29,
    comments: 6,
    authorId: "emp-006",
    createdAt: daysAgo(9),
    tags: ["Customer", "Process"],
    impact: "medium",
  },
  {
    id: "idea-005",
    title: "Green commute credits",
    description:
      "Reward points for carpooling or taking public transport to the office.",
    category: "Wellness",
    status: "draft",
    votes: 12,
    comments: 3,
    authorId: "emp-009",
    createdAt: minutesAgo(40),
    tags: ["Sustainability", "Benefits"],
    impact: "medium",
  },
];
