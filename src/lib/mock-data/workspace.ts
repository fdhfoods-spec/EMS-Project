import type { WorkspaceStats } from "@/types";
import { currentEmployee, employees } from "./employees";
import { attendanceOverview } from "./attendance";
import { weeklyChallenge } from "./challenges";

export const workspaceStats: WorkspaceStats = {
  employee: currentEmployee,
  attendanceStreak: attendanceOverview.streak,
  achievementPoints: 2480,
  pointsThisWeek: 120,
  level: 7,
  levelLabel: "Momentum Maker",
  nextLevelPoints: 3000,
  onlineTeammates: employees.filter((employee) => employee.status === "online").length,
  totalTeammates: employees.length,
  challengeProgress: Math.round(
    (weeklyChallenge.progress / weeklyChallenge.goal) * 100,
  ),
};

export const weekStreak = [
  { label: "M", done: true },
  { label: "T", done: true },
  { label: "W", done: true },
  { label: "T", done: true },
  { label: "F", done: true },
  { label: "S", done: false },
  { label: "S", done: false },
];
