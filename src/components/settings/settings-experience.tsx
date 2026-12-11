"use client";

import { useState } from "react";
import { useTheme } from "next-themes";
import {
  BellRing,
  Check,
  Laptop,
  Lock,
  LogOut,
  Mail,
  MessageSquare,
  Monitor,
  Moon,
  Palette,
  Save,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
  UserRound,
  Volume2,
  Zap,
} from "lucide-react";
import { toast } from "sonner";

import { currentEmployee } from "@/lib/mock-data/employees";
import { cn } from "@/lib/utils";
import { useMounted } from "@/hooks/use-mounted";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmployeeAvatar } from "@/components/shared/employee-avatar";

const themeOptions = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

const sessions = [
  {
    id: "session-1",
    device: "MacBook Pro · Chrome",
    location: "Bengaluru, IN",
    lastActive: "Active now",
    current: true,
    icon: Laptop,
  },
  {
    id: "session-2",
    device: "iPhone 15 · Orbit app",
    location: "Bengaluru, IN",
    lastActive: "2 hours ago",
    current: false,
    icon: Smartphone,
  },
  {
    id: "session-3",
    device: "Windows · Edge",
    location: "Mumbai, IN",
    lastActive: "Yesterday",
    current: false,
    icon: Monitor,
  },
];

function ToggleRow({
  title,
  description,
  checked,
  onCheckedChange,
  icon: Icon,
  tone = "primary",
}: {
  title: string;
  description: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  icon: React.ComponentType<{ className?: string }>;
  tone?: "primary" | "success" | "warning" | "info";
}) {
  const toneClass = {
    primary: "bg-primary-soft text-primary",
    success: "bg-success-soft text-success",
    warning: "bg-warning-soft text-warning",
    info: "bg-info-soft text-info",
  }[tone];

  return (
    <div className="flex items-center gap-3 rounded-2xl border border-border/50 bg-secondary/20 p-3">
      <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", toneClass)}>
        <Icon className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[12px] font-semibold">{title}</p>
        <p className="mt-0.5 text-[10.5px] leading-relaxed text-muted-foreground">
          {description}
        </p>
      </div>
      <Switch checked={checked} onCheckedChange={onCheckedChange} />
    </div>
  );
}

export function SettingsExperience() {
  const { theme, setTheme } = useTheme();
  const mounted = useMounted();

  const [profile, setProfile] = useState({
    firstName: currentEmployee.firstName,
    lastName: currentEmployee.lastName,
    email: currentEmployee.email,
    phone: currentEmployee.phone,
    designation: currentEmployee.designation,
    location: currentEmployee.location,
    bio: currentEmployee.bio ?? "",
  });

  const [preferences, setPreferences] = useState({
    compact: false,
    reduceMotion: false,
    sounds: true,
    digest: true,
  });

  const [notifications, setNotifications] = useState({
    announcements: true,
    challenges: true,
    whatsapp: true,
    attendance: true,
    mentions: false,
  });

  const [twoFactor, setTwoFactor] = useState(true);
  const [passwords, setPasswords] = useState({ current: "", next: "" });

  const saveProfile = () => {
    toast.success("Profile updated", {
      description: "Your changes are saved for this demo workspace.",
    });
  };

  return (
    <Tabs defaultValue="profile" className="space-y-4">
      <div className="hide-scrollbar -mx-1 overflow-x-auto px-1">
        <TabsList className="h-10 w-max">
          <TabsTrigger value="profile">
            <UserRound />
            Profile
          </TabsTrigger>
          <TabsTrigger value="appearance">
            <Palette />
            Appearance
          </TabsTrigger>
          <TabsTrigger value="notifications">
            <BellRing />
            Notifications
          </TabsTrigger>
          <TabsTrigger value="security">
            <ShieldCheck />
            Security
          </TabsTrigger>
        </TabsList>
      </div>

      <TabsContent value="profile" className="mt-0 space-y-4">
        <Card className="overflow-hidden">
          <div className="relative h-24 bg-[linear-gradient(120deg,hsl(var(--primary)/0.9),hsl(258_85%_66%)_55%,hsl(var(--info)/0.85))] sm:h-28">
            <div className="dot-grid absolute inset-0 opacity-30" />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_10%,rgba(255,255,255,0.35),transparent_45%)]" />
          </div>
          <CardContent className="relative px-5 pb-5 pt-0 sm:px-6">
            <div className="-mt-10 flex flex-wrap items-end gap-4">
              <EmployeeAvatar
                name={`${profile.firstName} ${profile.lastName}`}
                status={currentEmployee.status}
                size="2xl"
                ring
              />
              <div className="mb-1 min-w-0 flex-1">
                <p className="text-[16px] font-bold tracking-tight">
                  {profile.firstName} {profile.lastName}
                </p>
                <p className="text-[11.5px] text-muted-foreground">
                  {profile.designation} · {currentEmployee.department}
                </p>
              </div>
              <div className="mb-1 flex items-center gap-2">
                <Badge variant="secondary" size="sm">
                  {currentEmployee.employeeId}
                </Badge>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    toast("Photo upload", {
                      description: "Avatar uploads arrive with Supabase Storage.",
                    })
                  }
                >
                  Change photo
                </Button>
              </div>
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="firstName">First name</Label>
                <Input
                  id="firstName"
                  value={profile.firstName}
                  onChange={(event) =>
                    setProfile({ ...profile, firstName: event.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="lastName">Last name</Label>
                <Input
                  id="lastName"
                  value={profile.lastName}
                  onChange={(event) =>
                    setProfile({ ...profile, lastName: event.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="email">Work email</Label>
                <Input
                  id="email"
                  type="email"
                  value={profile.email}
                  onChange={(event) =>
                    setProfile({ ...profile, email: event.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="phone">Phone</Label>
                <Input
                  id="phone"
                  value={profile.phone}
                  onChange={(event) =>
                    setProfile({ ...profile, phone: event.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="designation">Designation</Label>
                <Input
                  id="designation"
                  value={profile.designation}
                  onChange={(event) =>
                    setProfile({ ...profile, designation: event.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="location">Location</Label>
                <Input
                  id="location"
                  value={profile.location}
                  onChange={(event) =>
                    setProfile({ ...profile, location: event.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="bio">About you</Label>
                <Textarea
                  id="bio"
                  value={profile.bio}
                  onChange={(event) =>
                    setProfile({ ...profile, bio: event.target.value })
                  }
                  placeholder="A line or two about what you love building."
                />
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-4">
              <p className="text-[10.5px] text-muted-foreground">
                Some fields are managed by People Experience.
              </p>
              <Button variant="gradient" size="sm" onClick={saveProfile}>
                <Save className="size-3.5" />
                Save changes
              </Button>
            </div>
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="appearance" className="mt-0 grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader className="pb-3">
            <h2 className="text-[15px] font-semibold tracking-tight">Theme</h2>
            <p className="text-[12px] text-muted-foreground">
              Choose how Orbit looks on this device
            </p>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
              {themeOptions.map((option) => {
                const Icon = option.icon;
                const active = mounted && theme === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => {
                      setTheme(option.value);
                      toast(`Theme set to ${option.label.toLowerCase()}`, {
                        description: "Your preference is remembered on this device.",
                      });
                    }}
                    className={cn(
                      "group relative overflow-hidden rounded-2xl border p-2 text-left transition-all",
                      active
                        ? "border-primary/60 ring-2 ring-primary/20"
                        : "border-border/60 hover:border-border",
                    )}
                    aria-pressed={active}
                  >
                    <div
                      className={cn(
                        "mb-2 h-[74px] overflow-hidden rounded-xl border p-1.5",
                        option.value === "dark"
                          ? "border-white/10 bg-[#0c0c16]"
                          : option.value === "light"
                            ? "border-black/5 bg-[#f6f6fb]"
                            : "border-border bg-[linear-gradient(135deg,#f6f6fb_50%,#0c0c16_50%)]",
                      )}
                    >
                      <div className="flex items-center gap-1">
                        <span className="size-1.5 rounded-full bg-[#f87171]" />
                        <span className="size-1.5 rounded-full bg-[#fbbf24]" />
                        <span className="size-1.5 rounded-full bg-[#34d399]" />
                      </div>
                      <div className="mt-1.5 flex gap-1.5">
                        <div
                          className={cn(
                            "h-10 w-3 rounded-sm",
                            option.value === "dark" ? "bg-white/10" : "bg-black/10",
                          )}
                        />
                        <div className="flex-1 space-y-1">
                          <div
                            className={cn(
                              "h-2.5 w-full rounded-sm",
                              option.value === "dark" ? "bg-white/15" : "bg-black/10",
                            )}
                          />
                          <div
                            className={cn(
                              "h-2 w-2/3 rounded-sm",
                              option.value === "dark" ? "bg-white/10" : "bg-black/5",
                            )}
                          />
                          <div className="h-4 w-full rounded-sm bg-[linear-gradient(90deg,#6366f1,#8b5cf6)] opacity-80" />
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 px-1 pb-1">
                      <Icon className="size-3.5 text-muted-foreground" />
                      <span className="text-[11px] font-semibold">{option.label}</span>
                      {active ? (
                        <span className="ml-auto grid size-4 place-items-center rounded-full bg-primary text-white">
                          <Check className="size-2.5" />
                        </span>
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="mt-4 flex items-start gap-2 rounded-xl bg-primary-soft/50 p-3">
              <Sparkles className="mt-0.5 size-3.5 shrink-0 text-primary" />
              <p className="text-[10px] leading-relaxed text-muted-foreground">
                Orbit automatically respects your system theme when set to System.
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <h2 className="text-[15px] font-semibold tracking-tight">
              Experience
            </h2>
            <p className="text-[12px] text-muted-foreground">
              Tune the feel of your workspace
            </p>
          </CardHeader>
          <CardContent className="space-y-2.5">
            <ToggleRow
              title="Compact mode"
              description="Denser spacing for smaller screens"
              icon={Zap}
              tone="warning"
              checked={preferences.compact}
              onCheckedChange={(checked) =>
                setPreferences({ ...preferences, compact: checked })
              }
            />
            <ToggleRow
              title="Reduce motion"
              description="Limit animations and transitions"
              icon={Sparkles}
              tone="info"
              checked={preferences.reduceMotion}
              onCheckedChange={(checked) =>
                setPreferences({ ...preferences, reduceMotion: checked })
              }
            />
            <ToggleRow
              title="Sound effects"
              description="Soft cues on check-in and rewards"
              icon={Volume2}
              tone="success"
              checked={preferences.sounds}
              onCheckedChange={(checked) =>
                setPreferences({ ...preferences, sounds: checked })
              }
            />
            <ToggleRow
              title="Weekly digest"
              description="A Monday summary in your inbox"
              icon={Mail}
              checked={preferences.digest}
              onCheckedChange={(checked) =>
                setPreferences({ ...preferences, digest: checked })
              }
            />
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="notifications" className="mt-0 max-w-3xl">
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-[15px] font-semibold tracking-tight">
                  Notification preferences
                </h2>
                <p className="text-[12px] text-muted-foreground">
                  Choose what reaches you, and where
                </p>
              </div>
              <Badge variant="soft" size="sm">
                Smart delivery on
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-2.5">
            <ToggleRow
              title="Company announcements"
              description="Email and in-app updates from leadership"
              icon={BellRing}
              checked={notifications.announcements}
              onCheckedChange={(checked) =>
                setNotifications({ ...notifications, announcements: checked })
              }
            />
            <ToggleRow
              title="Challenge nudges"
              description="Progress reminders and reward unlocks"
              icon={Sparkles}
              tone="warning"
              checked={notifications.challenges}
              onCheckedChange={(checked) =>
                setNotifications({ ...notifications, challenges: checked })
              }
            />
            <ToggleRow
              title="WhatsApp announcements"
              description="Critical updates delivered to WhatsApp"
              icon={MessageSquare}
              tone="success"
              checked={notifications.whatsapp}
              onCheckedChange={(checked) =>
                setNotifications({ ...notifications, whatsapp: checked })
              }
            />
            <ToggleRow
              title="Attendance reminders"
              description="A gentle nudge if you forget to check in"
              icon={Zap}
              tone="info"
              checked={notifications.attendance}
              onCheckedChange={(checked) =>
                setNotifications({ ...notifications, attendance: checked })
              }
            />
            <ToggleRow
              title="Mentions and appreciation"
              description="When teammates mention or thank you"
              icon={Mail}
              checked={notifications.mentions}
              onCheckedChange={(checked) =>
                setNotifications({ ...notifications, mentions: checked })
              }
            />
            <div className="mt-2 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-border/70 bg-secondary/20 p-3">
              <div>
                <p className="text-[11.5px] font-semibold">Quiet hours</p>
                <p className="text-[10px] text-muted-foreground">
                  Notifications pause from 9:00 PM to 8:00 AM IST
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  toast("Quiet hours", {
                    description: "Schedule editor arrives with the notifications module.",
                  })
                }
              >
                Edit schedule
              </Button>
            </div>
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="security" className="mt-0 grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <h2 className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
                <Lock className="size-4 text-primary" />
                Password
              </h2>
              <p className="text-[12px] text-muted-foreground">
                Use a strong password you don&apos;t reuse elsewhere
              </p>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="currentPassword">Current password</Label>
                <Input
                  id="currentPassword"
                  type="password"
                  value={passwords.current}
                  onChange={(event) =>
                    setPasswords({ ...passwords, current: event.target.value })
                  }
                  placeholder="••••••••"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="nextPassword">New password</Label>
                <Input
                  id="nextPassword"
                  type="password"
                  value={passwords.next}
                  onChange={(event) =>
                    setPasswords({ ...passwords, next: event.target.value })
                  }
                  placeholder="At least 8 characters"
                />
              </div>
              <Button
                variant="gradient"
                size="sm"
                onClick={() => {
                  if (!passwords.current || passwords.next.length < 8) {
                    toast.error("Check your password", {
                      description:
                        "Enter your current password and a new one with 8+ characters.",
                    });
                    return;
                  }
                  setPasswords({ current: "", next: "" });
                  toast.success("Password updated", {
                    description: "You'll stay signed in on this device.",
                  });
                }}
              >
                Update password
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-3 pt-5">
              <div className="flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-xl bg-success-soft text-success">
                  <ShieldCheck className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="text-[12.5px] font-semibold">
                      Two-factor authentication
                    </p>
                    <Badge variant={twoFactor ? "success" : "muted"} size="sm">
                      {twoFactor ? "Enabled" : "Off"}
                    </Badge>
                  </div>
                  <p className="text-[10.5px] text-muted-foreground">
                    An extra layer of security on every sign-in
                  </p>
                </div>
                <Switch
                  checked={twoFactor}
                  onCheckedChange={(checked) => {
                    setTwoFactor(checked);
                    toast(checked ? "2FA enabled" : "2FA disabled", {
                      description: checked
                        ? "Authenticator verification is now required."
                        : "You can re-enable this anytime in Security.",
                    });
                  }}
                />
              </div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader className="pb-3">
            <h2 className="text-[15px] font-semibold tracking-tight">
              Active sessions
            </h2>
            <p className="text-[12px] text-muted-foreground">
              Devices currently signed in to your account
            </p>
          </CardHeader>
          <CardContent className="space-y-2">
            {sessions.map((session) => {
              const Icon = session.icon;
              return (
                <div
                  key={session.id}
                  className="flex items-center gap-3 rounded-2xl border border-border/50 bg-secondary/20 p-3"
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-card text-muted-foreground ring-1 ring-border/60">
                    <Icon className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11.5px] font-semibold">
                      {session.device}
                    </p>
                    <p className="text-[10px] text-muted-foreground">
                      {session.location} · {session.lastActive}
                    </p>
                  </div>
                  {session.current ? (
                    <Badge variant="success" size="sm">
                      This device
                    </Badge>
                  ) : (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-[10px] text-muted-foreground"
                      onClick={() =>
                        toast("Session revoked", {
                          description: `${session.device} has been signed out.`,
                        })
                      }
                    >
                      Revoke
                    </Button>
                  )}
                </div>
              );
            })}
            <div className="mt-2 rounded-2xl border border-danger/20 bg-danger-soft/40 p-3">
              <p className="text-[11.5px] font-semibold text-danger">
                Sign out everywhere
              </p>
              <p className="mt-0.5 text-[10px] text-muted-foreground">
                Ends every session except this one. Use it if something feels off.
              </p>
              <Button
                variant="outline"
                size="sm"
                className="mt-2 h-8 border-danger/30 text-[10.5px] text-danger hover:bg-danger-soft"
                onClick={() =>
                  toast("Signed out of other sessions", {
                    description: "Only this device remains active.",
                  })
                }
              >
                <LogOut className="size-3.5" />
                Sign out other devices
              </Button>
            </div>
          </CardContent>
        </Card>
      </TabsContent>
    </Tabs>
  );
}
