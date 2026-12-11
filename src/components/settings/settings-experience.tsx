"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  AlertCircle,
  BellRing,
  Check,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogOut,
  Mail,
  MessageSquare,
  Monitor,
  Moon,
  Palette,
  RefreshCw,
  Save,
  ShieldCheck,
  Sparkles,
  Sun,
  UserRound,
  Volume2,
  Zap,
} from "lucide-react";
import { toast } from "sonner";

import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type { SelfProfileRecord } from "@/lib/validation/profile";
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

function formatEmploymentStatus(status: string): string {
  switch (status.toLowerCase()) {
    case "active":
      return "Active";
    case "on_leave":
    case "on-leave":
      return "On leave";
    case "inactive":
      return "Inactive";
    case "archived":
      return "Archived";
    default:
      return status.replace(/[_-]+/g, " ").replace(/\b\w/g, (char) => char.toUpperCase());
  }
}

function getEmploymentStatusBadgeVariant(
  status: string,
): "success" | "warning" | "secondary" | "danger" {
  switch (status.toLowerCase()) {
    case "active":
      return "success";
    case "on_leave":
    case "on-leave":
      return "warning";
    case "archived":
      return "danger";
    default:
      return "secondary";
  }
}

function getAvatarPresenceStatus(
  employmentStatus: string,
): "online" | "away" | "offline" {
  switch (employmentStatus.toLowerCase()) {
    case "active":
      return "online";
    case "on_leave":
    case "on-leave":
      return "away";
    default:
      return "offline";
  }
}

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

export function SettingsExperience({
  initialProfile,
  profileLoadError = null,
}: {
  initialProfile: SelfProfileRecord | null;
  profileLoadError?: string | null;
}) {
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const mounted = useMounted();

  const [savedProfile, setSavedProfile] = useState<SelfProfileRecord | null>(
    initialProfile,
  );
  const [profileForm, setProfileForm] = useState({
    firstName: initialProfile?.firstName ?? "",
    lastName: initialProfile?.lastName ?? "",
    phone: initialProfile?.phone ?? "",
    location: initialProfile?.location ?? "",
    bio: initialProfile?.bio ?? "",
  });
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(
    profileLoadError,
  );
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);
  const profileSubmittingRef = useRef(false);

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

  const configured = isSupabaseConfigured();
  const [passwords, setPasswords] = useState({
    current: "",
    next: "",
    confirm: "",
  });
  const [showPasswords, setShowPasswords] = useState(false);
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const passwordSubmittingRef = useRef(false);
  const [signingOutOthers, setSigningOutOthers] = useState(false);

  const handlePasswordUpdate = async (event: React.FormEvent) => {
    event.preventDefault();
    if (passwordSubmittingRef.current) return;
    setPasswordError(null);

    if (!configured) {
      const message =
        "Password updates are unavailable because Supabase Auth is not configured.";
      setPasswordError(message);
      toast.error("Authentication unavailable", { description: message });
      return;
    }

    if (!passwords.current) {
      setPasswordError("Enter your current password to verify your identity.");
      return;
    }

    if (passwords.next.length < 8) {
      setPasswordError("New password must be at least 8 characters long.");
      return;
    }

    if (passwords.next !== passwords.confirm) {
      setPasswordError("New password and confirmation do not match.");
      return;
    }

    if (passwords.next === passwords.current) {
      setPasswordError(
        "Choose a new password that is different from your current password.",
      );
      return;
    }

    passwordSubmittingRef.current = true;
    setPasswordLoading(true);

    try {
      const supabase = createSupabaseBrowserClient();
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user?.email) {
        const message =
          "Could not verify your active session. Please sign in again.";
        setPasswordError(message);
        toast.error("Session required", { description: message });
        return;
      }

      const { error: reauthError } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: passwords.current,
      });

      if (reauthError) {
        const message = "Your current password is incorrect.";
        setPasswordError(message);
        toast.error("Verification failed", { description: message });
        return;
      }

      const { error: updateError } = await supabase.auth.updateUser({
        password: passwords.next,
      });

      if (updateError) {
        setPasswordError(updateError.message);
        toast.error("Could not update password", {
          description: updateError.message,
        });
        return;
      }

      setPasswords({ current: "", next: "", confirm: "" });
      setPasswordError(null);
      toast.success("Password updated", {
        description: "Your Orbit account password has been changed.",
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Could not update your password. Please try again.";
      setPasswordError(message);
      toast.error("Could not update password", { description: message });
    } finally {
      passwordSubmittingRef.current = false;
      setPasswordLoading(false);
    }
  };

  const handleSignOutOtherDevices = async () => {
    if (signingOutOthers) return;
    if (!configured) {
      toast.error("Session management unavailable", {
        description: "Supabase Auth is not configured in this environment.",
      });
      return;
    }

    setSigningOutOthers(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.signOut({ scope: "others" });
      if (error) {
        toast.error("Could not sign out other devices", {
          description: error.message,
        });
        return;
      }
      toast.success("Signed out of other devices", {
        description: "All other active sessions have been revoked.",
      });
    } catch (error) {
      toast.error("Could not sign out other devices", {
        description:
          error instanceof Error ? error.message : "Please try again.",
      });
    } finally {
      setSigningOutOthers(false);
    }
  };

  const reloadProfile = async () => {
    if (profileLoading) return;
    setProfileLoading(true);
    setProfileError(null);
    setProfileSuccess(null);

    try {
      const response = await fetch("/api/profile", {
        method: "GET",
        cache: "no-store",
      });
      const payload = (await response.json().catch(() => ({}))) as {
        profile?: SelfProfileRecord;
        error?: string;
      };

      if (!response.ok || !payload.profile) {
        const message =
          payload.error || "Could not load your employee profile.";
        setProfileError(message);
        return;
      }

      setSavedProfile(payload.profile);
      setProfileForm({
        firstName: payload.profile.firstName,
        lastName: payload.profile.lastName,
        phone: payload.profile.phone,
        location: payload.profile.location,
        bio: payload.profile.bio,
      });
    } catch (error) {
      setProfileError(
        error instanceof Error
          ? error.message
          : "Could not load your employee profile.",
      );
    } finally {
      setProfileLoading(false);
    }
  };

  const hasProfileChanges = Boolean(
    savedProfile &&
      (profileForm.firstName.trim() !== savedProfile.firstName ||
        profileForm.lastName.trim() !== savedProfile.lastName ||
        profileForm.phone.trim() !== savedProfile.phone ||
        profileForm.location.trim() !== savedProfile.location ||
        profileForm.bio.trim() !== savedProfile.bio),
  );

  const handleSaveProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    if (profileSubmittingRef.current || !savedProfile) return;

    setProfileError(null);
    setProfileSuccess(null);

    const trimmedFirstName = profileForm.firstName.trim();
    const trimmedLastName = profileForm.lastName.trim();

    if (!trimmedFirstName) {
      setProfileError("First name is required.");
      return;
    }

    if (!trimmedLastName) {
      setProfileError("Last name is required.");
      return;
    }

    profileSubmittingRef.current = true;
    setProfileSaving(true);

    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          first_name: trimmedFirstName,
          last_name: trimmedLastName,
          phone: profileForm.phone.trim(),
          location: profileForm.location.trim(),
          bio: profileForm.bio.trim(),
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        profile?: SelfProfileRecord;
        error?: string;
      };

      if (!response.ok || !payload.profile) {
        const message =
          payload.error || "Could not save your profile changes.";
        setProfileError(message);
        toast.error("Profile update failed", { description: message });
        return;
      }

      setSavedProfile(payload.profile);
      setProfileForm({
        firstName: payload.profile.firstName,
        lastName: payload.profile.lastName,
        phone: payload.profile.phone,
        location: payload.profile.location,
        bio: payload.profile.bio,
      });
      setProfileSuccess("Your profile changes have been saved.");
      toast.success("Profile updated", {
        description: "Your employee profile has been saved.",
      });
      router.refresh();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Could not save your profile changes.";
      setProfileError(message);
      toast.error("Profile update failed", { description: message });
    } finally {
      profileSubmittingRef.current = false;
      setProfileSaving(false);
    }
  };

  const displayFullName =
    `${profileForm.firstName.trim()} ${profileForm.lastName.trim()}`.trim() ||
    savedProfile?.email ||
    "Employee";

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
        {profileLoading && !savedProfile ? (
          <Card>
            <CardContent className="flex items-center justify-center gap-2.5 py-12 text-[12.5px] text-muted-foreground">
              <Loader2 className="size-4 animate-spin text-primary" />
              Loading your employee profile...
            </CardContent>
          </Card>
        ) : !savedProfile ? (
          <Card>
            <CardContent className="flex flex-col items-start gap-3 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
              <div className="flex items-start gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-destructive/10 text-destructive">
                  <AlertCircle className="size-4" />
                </span>
                <div>
                  <p className="text-[13.5px] font-semibold">
                    Profile unavailable
                  </p>
                  <p className="mt-0.5 text-[12px] text-muted-foreground">
                    {profileError ??
                      "We could not load your employee profile from Supabase."}
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={reloadProfile}
                disabled={profileLoading}
              >
                {profileLoading ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="size-3.5" />
                )}
                Retry
              </Button>
            </CardContent>
          </Card>
        ) : (
          <Card className="overflow-hidden">
            <div className="relative h-24 bg-[linear-gradient(120deg,hsl(var(--primary)/0.9),hsl(258_85%_66%)_55%,hsl(var(--info)/0.85))] sm:h-28">
              <div className="dot-grid absolute inset-0 opacity-30" />
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_10%,rgba(255,255,255,0.35),transparent_45%)]" />
            </div>
            <CardContent className="relative px-5 pb-5 pt-0 sm:px-6">
              <div className="-mt-10 flex flex-wrap items-end gap-4">
                <EmployeeAvatar
                  name={displayFullName}
                  status={getAvatarPresenceStatus(savedProfile.employmentStatus)}
                  size="2xl"
                  ring
                />
                <div className="mb-1 min-w-0 flex-1">
                  <p className="text-[16px] font-bold tracking-tight">
                    {displayFullName}
                  </p>
                  <p className="text-[11.5px] text-muted-foreground">
                    {[savedProfile.designation, savedProfile.department]
                      .filter(Boolean)
                      .join(" · ") || "Workspace member"}
                  </p>
                </div>
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  {savedProfile.employeeId && (
                    <Badge variant="secondary" size="sm">
                      {savedProfile.employeeId}
                    </Badge>
                  )}
                  <Badge
                    variant={getEmploymentStatusBadgeVariant(
                      savedProfile.employmentStatus,
                    )}
                    size="sm"
                  >
                    {formatEmploymentStatus(savedProfile.employmentStatus)}
                  </Badge>
                </div>
              </div>

              <form onSubmit={handleSaveProfile} noValidate>
                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="firstName">First name</Label>
                    <Input
                      id="firstName"
                      value={profileForm.firstName}
                      onChange={(event) => {
                        setProfileError(null);
                        setProfileSuccess(null);
                        setProfileForm({
                          ...profileForm,
                          firstName: event.target.value,
                        });
                      }}
                      disabled={profileSaving}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="lastName">Last name</Label>
                    <Input
                      id="lastName"
                      value={profileForm.lastName}
                      onChange={(event) => {
                        setProfileError(null);
                        setProfileSuccess(null);
                        setProfileForm({
                          ...profileForm,
                          lastName: event.target.value,
                        });
                      }}
                      disabled={profileSaving}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="email">Work email</Label>
                    <Input
                      id="email"
                      type="email"
                      value={savedProfile.email}
                      readOnly
                      disabled
                      aria-readonly="true"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="phone">Phone</Label>
                    <Input
                      id="phone"
                      value={profileForm.phone}
                      onChange={(event) => {
                        setProfileError(null);
                        setProfileSuccess(null);
                        setProfileForm({
                          ...profileForm,
                          phone: event.target.value,
                        });
                      }}
                      placeholder="+91 98765 43210"
                      disabled={profileSaving}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="employeeId">Employee ID</Label>
                    <Input
                      id="employeeId"
                      value={savedProfile.employeeId ?? "Not assigned"}
                      readOnly
                      disabled
                      aria-readonly="true"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="employmentStatus">Employment status</Label>
                    <Input
                      id="employmentStatus"
                      value={formatEmploymentStatus(
                        savedProfile.employmentStatus,
                      )}
                      readOnly
                      disabled
                      aria-readonly="true"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="department">Department</Label>
                    <Input
                      id="department"
                      value={savedProfile.department || "Not assigned"}
                      readOnly
                      disabled
                      aria-readonly="true"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="designation">Designation</Label>
                    <Input
                      id="designation"
                      value={savedProfile.designation || "Not assigned"}
                      readOnly
                      disabled
                      aria-readonly="true"
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="location">Location</Label>
                    <Input
                      id="location"
                      value={profileForm.location}
                      onChange={(event) => {
                        setProfileError(null);
                        setProfileSuccess(null);
                        setProfileForm({
                          ...profileForm,
                          location: event.target.value,
                        });
                      }}
                      placeholder="City, Country"
                      disabled={profileSaving}
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="bio">Bio</Label>
                    <Textarea
                      id="bio"
                      value={profileForm.bio}
                      onChange={(event) => {
                        setProfileError(null);
                        setProfileSuccess(null);
                        setProfileForm({
                          ...profileForm,
                          bio: event.target.value,
                        });
                      }}
                      placeholder="A line or two about what you love building."
                      disabled={profileSaving}
                    />
                  </div>
                </div>

                {profileError && (
                  <div
                    role="alert"
                    className="mt-4 flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-[11.5px] text-destructive"
                  >
                    <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
                    <span>{profileError}</span>
                  </div>
                )}

                {profileSuccess && !profileError && (
                  <div
                    role="status"
                    className="mt-4 flex items-start gap-2 rounded-xl border border-success/30 bg-success-soft/60 px-3 py-2 text-[11.5px] text-success"
                  >
                    <Check className="mt-0.5 size-3.5 shrink-0" />
                    <span>{profileSuccess}</span>
                  </div>
                )}

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-4">
                  <p className="text-[10.5px] text-muted-foreground">
                    Email, Employee ID, Department, Designation, and Employment
                    status are managed by HR.
                  </p>
                  <Button
                    type="submit"
                    variant="gradient"
                    size="sm"
                    disabled={profileSaving || !hasProfileChanges}
                  >
                    {profileSaving ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Save className="size-3.5" />
                    )}
                    {profileSaving ? "Saving..." : "Save changes"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}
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
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
                    <Lock className="size-4 text-primary" />
                    Password
                  </h2>
                  <p className="text-[12px] text-muted-foreground">
                    Verify your current password before setting a new one
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPasswords((prev) => !prev)}
                  aria-label={showPasswords ? "Hide passwords" : "Show passwords"}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                >
                  {showPasswords ? (
                    <>
                      <EyeOff className="size-3.5" />
                      Hide
                    </>
                  ) : (
                    <>
                      <Eye className="size-3.5" />
                      Show
                    </>
                  )}
                </button>
              </div>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={handlePasswordUpdate}
                className="space-y-3"
                noValidate
              >
                {passwordError ? (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-danger/30 bg-danger-soft/40 p-3 text-[11.5px] text-danger"
                  >
                    <AlertCircle className="mt-0.5 size-4 shrink-0" />
                    <span>{passwordError}</span>
                  </div>
                ) : null}
                <div className="space-y-1.5">
                  <Label htmlFor="currentPassword">Current password</Label>
                  <Input
                    id="currentPassword"
                    type={showPasswords ? "text" : "password"}
                    autoComplete="current-password"
                    value={passwords.current}
                    onChange={(event) => {
                      setPasswordError(null);
                      setPasswords({ ...passwords, current: event.target.value });
                    }}
                    placeholder="Enter current password"
                    disabled={passwordLoading}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="nextPassword">New password</Label>
                  <Input
                    id="nextPassword"
                    type={showPasswords ? "text" : "password"}
                    autoComplete="new-password"
                    value={passwords.next}
                    onChange={(event) => {
                      setPasswordError(null);
                      setPasswords({ ...passwords, next: event.target.value });
                    }}
                    placeholder="At least 8 characters"
                    disabled={passwordLoading}
                    minLength={8}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="confirmNewPassword">Confirm new password</Label>
                  <Input
                    id="confirmNewPassword"
                    type={showPasswords ? "text" : "password"}
                    autoComplete="new-password"
                    value={passwords.confirm}
                    onChange={(event) => {
                      setPasswordError(null);
                      setPasswords({ ...passwords, confirm: event.target.value });
                    }}
                    placeholder="Repeat new password"
                    disabled={passwordLoading}
                    minLength={8}
                    required
                  />
                </div>
                <Button
                  type="submit"
                  variant="gradient"
                  size="sm"
                  disabled={passwordLoading}
                >
                  {passwordLoading ? (
                    <>
                      <Loader2 className="size-3.5 animate-spin" />
                      Updating password…
                    </>
                  ) : (
                    "Update password"
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-3 pt-5">
              <div className="flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-muted-foreground">
                  <ShieldCheck className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[12.5px] font-semibold">
                      Two-factor authentication
                    </p>
                    <Badge variant="muted" size="sm">
                      Unavailable
                    </Badge>
                  </div>
                  <p className="mt-1 text-[10.5px] leading-relaxed text-muted-foreground">
                    Authenticator-based two-factor enrollment is not yet
                    supported in this workspace.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-[15px] font-semibold tracking-tight">
                  Session security
                </h2>
                <p className="text-[12px] text-muted-foreground">
                  Manage signed-in sessions for your account
                </p>
              </div>
              <Badge variant="success" size="sm">
                This device active
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="rounded-2xl border border-border/60 bg-secondary/20 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[12px] font-semibold">
                  Per-device session list
                </p>
                <Badge variant="muted" size="sm">
                  Unavailable
                </Badge>
              </div>
              <p className="mt-1 text-[10.5px] leading-relaxed text-muted-foreground">
                Viewing or revoking individual devices is not currently
                supported. You can revoke all other active sessions at once
                below.
              </p>
            </div>

            <div className="rounded-2xl border border-danger/20 bg-danger-soft/40 p-3.5">
              <p className="text-[11.5px] font-semibold text-danger">
                Sign out other devices
              </p>
              <p className="mt-0.5 text-[10.5px] leading-relaxed text-muted-foreground">
                Revokes all other signed-in sessions for your account while
                keeping this device signed in.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-3 h-8 border-danger/30 text-[10.5px] text-danger hover:bg-danger-soft"
                disabled={signingOutOthers}
                onClick={() => void handleSignOutOtherDevices()}
              >
                {signingOutOthers ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" />
                    Signing out other devices…
                  </>
                ) : (
                  <>
                    <LogOut className="size-3.5" />
                    Sign out other devices
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      </TabsContent>
    </Tabs>
  );
}
