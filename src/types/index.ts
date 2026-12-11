export type EmployeeStatus = "online" | "away" | "offline" | "on-leave";

export type EmployeeRole = "admin" | "manager" | "employee";

export type Department = "Engineering" | "Design" | "Product" | "Marketing" | "People";

export type WorkMode = "office" | "remote" | "hybrid";

export interface Employee {
  id: string;
  employeeId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  designation: string;
  department: Department;
  role: EmployeeRole;
  status: EmployeeStatus;
  joinedAt: string;
  birthday: string;
  location: string;
  timezone: string;
  workMode: WorkMode;
  skills: string[];
  bio?: string;
  managerId?: string;
}

export type AttendanceStatus =
  | "not-checked-in"
  | "working"
  | "on-break"
  | "checked-out"
  | "on-leave"
  | "holiday";

export type VerificationMethod = "face" | "biometric" | "geo" | "web";

export interface AttendanceRecord {
  id: string;
  employeeId: string;
  date: string;
  checkInAt: string | null;
  checkOutAt: string | null;
  status: AttendanceStatus;
  method: VerificationMethod | null;
  workMode: WorkMode;
  breakMinutes: number;
  totalMinutes: number | null;
}

export type AttendanceDayStatus =
  | "present"
  | "late"
  | "absent"
  | "leave"
  | "holiday"
  | "weekend";

export interface AttendanceDay {
  date: string;
  label: string;
  status: AttendanceDayStatus;
  checkInAt?: string;
  checkOutAt?: string;
  hours?: number;
}

export interface AttendanceOverview {
  streak: number;
  onTimeRate: number;
  presentDays: number;
  lateDays: number;
  leaveDays: number;
  averageHours: number;
  days: AttendanceDay[];
  today: AttendanceRecord;
}

export type AnnouncementCategory =
  | "company"
  | "policy"
  | "celebration"
  | "product"
  | "urgent";

export type AnnouncementPriority = "high" | "normal" | "low";

export interface Announcement {
  id: string;
  title: string;
  excerpt: string;
  body: string;
  category: AnnouncementCategory;
  priority: AnnouncementPriority;
  authorId: string;
  publishedAt: string;
  pinned: boolean;
  read: boolean;
  reactions: number;
  attachmentCount?: number;
}

export type ChallengeCategory = "wellness" | "learning" | "teamwork" | "innovation";

export interface Challenge {
  id: string;
  title: string;
  description: string;
  category: ChallengeCategory;
  emoji: string;
  progress: number;
  goal: number;
  unit: string;
  rewardPoints: number;
  endsAt: string;
  participants: number;
  joined: boolean;
  accent: "primary" | "success" | "warning" | "info";
}

export interface LeaderboardEntry {
  employeeId: string;
  points: number;
  rank: number;
  change: "up" | "down" | "same";
}

export type AchievementIcon =
  | "star"
  | "flame"
  | "trophy"
  | "zap"
  | "heart"
  | "sparkles"
  | "target"
  | "medal";

export interface Achievement {
  id: string;
  title: string;
  description: string;
  points: number;
  icon: AchievementIcon;
  unlockedAt: string | null;
  isNew?: boolean;
}

export type ActivityType =
  | "attendance"
  | "task"
  | "meeting"
  | "achievement"
  | "idea"
  | "social"
  | "leave";

export interface ActivityItem {
  id: string;
  type: ActivityType;
  title: string;
  description?: string;
  timestamp: string;
  actorId?: string;
  href?: string;
}

export type NotificationType =
  | "attendance"
  | "announcement"
  | "challenge"
  | "social"
  | "system"
  | "idea";

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  description: string;
  timestamp: string;
  read: boolean;
  actorId?: string;
  href?: string;
}

export type TeamMomentType =
  | "birthday"
  | "anniversary"
  | "new-joiner"
  | "company-event"
  | "achievement";

export interface TeamMoment {
  id: string;
  type: TeamMomentType;
  employeeId?: string;
  title: string;
  description: string;
  date: string;
  emoji: string;
  accent: "primary" | "success" | "warning" | "info";
}

export type IdeaStatus = "draft" | "review" | "approved" | "building" | "shipped";

export interface Idea {
  id: string;
  title: string;
  description: string;
  category: string;
  status: IdeaStatus;
  votes: number;
  comments: number;
  authorId: string;
  createdAt: string;
  tags: string[];
  impact: "low" | "medium" | "high";
}

export interface Appreciation {
  id: string;
  fromEmployeeId: string;
  toEmployeeId: string;
  message: string;
  emoji: string;
  createdAt: string;
}

export interface WorkspaceStats {
  employee: Employee;
  attendanceStreak: number;
  achievementPoints: number;
  pointsThisWeek: number;
  level: number;
  levelLabel: string;
  nextLevelPoints: number;
  onlineTeammates: number;
  totalTeammates: number;
  challengeProgress: number;
}

export interface AttendanceActionState {
  status: AttendanceStatus;
  checkInAt: string | null;
  checkOutAt: string | null;
  method: VerificationMethod;
  workMode: WorkMode;
}
