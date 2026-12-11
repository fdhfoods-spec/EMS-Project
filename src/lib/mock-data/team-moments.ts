import type { TeamMoment } from "@/types";
import { daysFromNow } from "@/lib/utils";

export const teamMoments: TeamMoment[] = [
  {
    id: "moment-001",
    type: "birthday",
    employeeId: "emp-006",
    title: "Meera's birthday is coming up",
    description: "Help make her day feel special. She turns another year more brilliant.",
    date: daysFromNow(2, 0, 0),
    emoji: "🎂",
    accent: "warning",
  },
  {
    id: "moment-002",
    type: "anniversary",
    employeeId: "emp-005",
    title: "Rohan hits 3 years at Orbit",
    description: "Three years of dependable systems and even better puns.",
    date: daysFromNow(4, 0, 0),
    emoji: "🎉",
    accent: "info",
  },
  {
    id: "moment-003",
    type: "company-event",
    title: "Orbit turns 5",
    description: "Cake, stories, and a look back at where we started. Friday, 5 PM.",
    date: daysFromNow(6, 17, 0),
    emoji: "🚀",
    accent: "primary",
  },
  {
    id: "moment-004",
    type: "achievement",
    employeeId: "emp-002",
    title: "Aarav shipped the new design system",
    description: "40+ components, one beautifully consistent product.",
    date: daysFromNow(-1, 14, 0),
    emoji: "🏆",
    accent: "success",
  },
];

export const featuredMoment = teamMoments[0];
