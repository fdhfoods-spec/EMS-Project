import type { Challenge, LeaderboardEntry } from "@/types";
import { daysFromNow } from "@/lib/utils";

export const challenges: Challenge[] = [
  {
    id: "challenge-001",
    title: "Deep Work Sprint",
    description:
      "Log 6 distraction-free focus sessions this week and reclaim your flow.",
    category: "learning",
    emoji: "🎯",
    progress: 4,
    goal: 6,
    unit: "sessions",
    rewardPoints: 250,
    endsAt: daysFromNow(3, 18),
    participants: 8,
    joined: true,
    accent: "primary",
  },
  {
    id: "challenge-002",
    title: "Move More",
    description: "Move for 30 minutes a day. Walk, stretch, run — your pick.",
    category: "wellness",
    emoji: "🏃",
    progress: 5,
    goal: 7,
    unit: "days",
    rewardPoints: 180,
    endsAt: daysFromNow(1, 21),
    participants: 6,
    joined: true,
    accent: "success",
  },
  {
    id: "challenge-003",
    title: "Share One Idea",
    description:
      "Post an idea in the Innovation Hub and gather 5 upvotes from the team.",
    category: "innovation",
    emoji: "💡",
    progress: 3,
    goal: 5,
    unit: "upvotes",
    rewardPoints: 300,
    endsAt: daysFromNow(6, 18),
    participants: 5,
    joined: true,
    accent: "warning",
  },
  {
    id: "challenge-004",
    title: "Praise a Teammate",
    description: "Send two genuine appreciations to the people who make work better.",
    category: "teamwork",
    emoji: "💜",
    progress: 2,
    goal: 2,
    unit: "shoutouts",
    rewardPoints: 120,
    endsAt: daysFromNow(-1, 18),
    participants: 10,
    joined: true,
    accent: "info",
  },
];

export const weeklyChallenge = challenges[0];

export const leaderboard: LeaderboardEntry[] = [
  { employeeId: "emp-002", points: 2640, rank: 1, change: "same" },
  { employeeId: "emp-001", points: 2480, rank: 2, change: "up" },
  { employeeId: "emp-008", points: 2210, rank: 3, change: "down" },
  { employeeId: "emp-005", points: 1980, rank: 4, change: "up" },
  { employeeId: "emp-009", points: 1840, rank: 5, change: "same" },
];
