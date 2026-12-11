import type { Appreciation } from "@/types";
import { hoursAgo, minutesAgo } from "@/lib/utils";

export const appreciations: Appreciation[] = [
  {
    id: "appr-001",
    fromEmployeeId: "emp-002",
    toEmployeeId: "emp-001",
    message:
      "The attendance timer feels ridiculously smooth. Beautiful craft, Dhanush.",
    emoji: "⚡",
    createdAt: minutesAgo(58),
  },
  {
    id: "appr-002",
    fromEmployeeId: "emp-004",
    toEmployeeId: "emp-008",
    message:
      "You made the launch story feel human. The whole team is sharing it.",
    emoji: "💜",
    createdAt: hoursAgo(3),
  },
  {
    id: "appr-003",
    fromEmployeeId: "emp-001",
    toEmployeeId: "emp-003",
    message:
      "Thanks for the thoughtful review notes. They made the hard parts feel simple.",
    emoji: "🙌",
    createdAt: hoursAgo(6),
  },
];
