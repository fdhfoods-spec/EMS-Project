import type { Announcement } from "@/types";
import { daysAgo, hoursAgo, minutesAgo } from "@/lib/utils";

export const announcements: Announcement[] = [
  {
    id: "ann-001",
    title: "Orbit 2.0 launches this Friday",
    excerpt:
      "A brand-new workspace, smarter check-ins, and the Innovation Hub go live for everyone.",
    body: "We've been building toward this for months. Orbit 2.0 brings a faster workspace, a redesigned attendance experience, and the first version of the Innovation Hub. Join the all-hands at 4 PM on Friday for a live walkthrough and a few surprises.",
    category: "product",
    priority: "high",
    authorId: "emp-004",
    publishedAt: minutesAgo(42),
    pinned: true,
    read: false,
    reactions: 24,
    attachmentCount: 1,
  },
  {
    id: "ann-002",
    title: "Updated hybrid work guidelines",
    excerpt:
      "Three core office days per week, flexible focus Fridays, and simpler travel approvals.",
    body: "Starting next month, teams will gather in the office three days a week, with Friday remaining a flexible focus day. Travel approvals are now handled directly inside Orbit.",
    category: "policy",
    priority: "normal",
    authorId: "emp-004",
    publishedAt: hoursAgo(3),
    pinned: false,
    read: false,
    reactions: 11,
  },
  {
    id: "ann-003",
    title: "Welcome back, Meera!",
    excerpt:
      "Our Product Lead is back from leave on Monday. Let's give her a warm Orbit welcome.",
    body: "Meera returns on Monday after a well-deserved break. Drop a note in #welcome-back and make her first day back a great one.",
    category: "celebration",
    priority: "normal",
    authorId: "emp-002",
    publishedAt: hoursAgo(7),
    pinned: false,
    read: true,
    reactions: 32,
  },
  {
    id: "ann-004",
    title: "Security upgrade: passkeys now supported",
    excerpt:
      "Sign in faster and safer. Passkeys are rolling out to every Orbit account this week.",
    body: "You can now add a passkey from Settings > Security. Passkeys replace passwords with device-level biometrics and are phishing resistant.",
    category: "company",
    priority: "low",
    authorId: "emp-009",
    publishedAt: daysAgo(1),
    pinned: false,
    read: true,
    reactions: 8,
  },
  {
    id: "ann-005",
    title: "Quarterly town hall notes are live",
    excerpt:
      "Highlights from Q3, our roadmap, and the questions you asked — all in one place.",
    body: "Missed the town hall? The recording and a one-page summary of decisions are now available in the Connect hub.",
    category: "company",
    priority: "low",
    authorId: "emp-010",
    publishedAt: daysAgo(2),
    pinned: false,
    read: true,
    reactions: 14,
  },
];

export const pinnedAnnouncement =
  announcements.find((announcement) => announcement.pinned) ?? announcements[0];
