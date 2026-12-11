"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import type {
  EmailDispatchResult,
  OfferLinkResult,
  OnboardingActionResult,
  OnboardingDraftInput,
  OnboardingEmployee,
  OnboardingManagerOption,
  OnboardingMode,
  OnboardingStatus,
  PublicOfferEmployee,
} from "@/types/onboarding";
import type { AuthChangeEvent } from "@supabase/supabase-js";

import type { Department } from "@/types";
import {
  defaultOfferEmail,
  defaultWelcomeEmail,
  offerTemplates,
  seedOnboardings,
} from "@/lib/mock-data/onboarding";
import { employees } from "@/lib/mock-data/employees";
import {
  buildOfferToken,
  departments as demoDepartments,
  getNextEmployeeId,
} from "@/lib/onboarding";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

const STORAGE_KEY = "orbit:onboarding:v1";

const demoManagers: OnboardingManagerOption[] = employees
  .filter((employee) => employee.role === "manager" || employee.role === "admin")
  .map((employee) => ({
    id: employee.id,
    name: `${employee.firstName} ${employee.lastName}`,
    designation: employee.designation,
    department: employee.department,
  }));

interface OnboardingContextValue {
  onboardings: OnboardingEmployee[];
  ready: boolean;
  error: string | null;
  mode: OnboardingMode;
  isDemo: boolean;
  nextEmployeeId: string;
  departments: Department[];
  managers: OnboardingManagerOption[];
  refresh: () => Promise<void>;
  saveDraft: (
    input: OnboardingDraftInput,
    id?: string,
  ) => Promise<OnboardingEmployee>;
  sendOffer: (id: string) => Promise<OnboardingActionResult>;
  acceptOffer: (token: string) => Promise<PublicOfferEmployee>;
  declineOffer: (token: string) => Promise<PublicOfferEmployee>;
  sendWelcome: (
    id: string,
    email?: { subject: string; message: string },
  ) => Promise<OnboardingActionResult>;
  updateStatus: (
    id: string,
    status: OnboardingStatus,
  ) => Promise<OnboardingEmployee>;
  inviteAccount: (id: string) => Promise<OnboardingActionResult>;
  createOfferLink: (id: string) => Promise<OfferLinkResult>;
  resetDemo: () => void;
}

const OnboardingContext = createContext<OnboardingContextValue | null>(null);

const demoEmailResult: EmailDispatchResult = {
  status: "preview",
  message:
    "Demo mode records the email as a preview. Connect Supabase and an email provider for live delivery.",
};

function upsertOnboarding(
  onboardings: OnboardingEmployee[],
  next: OnboardingEmployee,
) {
  const exists = onboardings.some((employee) => employee.id === next.id);
  if (!exists) return [next, ...onboardings];
  return onboardings.map((employee) =>
    employee.id === next.id ? next : employee,
  );
}

function createOnboarding(
  input: OnboardingDraftInput,
  existing: OnboardingEmployee | undefined,
  nextEmployeeId: string,
): OnboardingEmployee {
  const now = new Date().toISOString();
  const template =
    offerTemplates.find((item) => item.id === input.offerTemplateId) ??
    offerTemplates[0];
  const id =
    existing?.id ??
    `ob-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const token = existing?.token ?? buildOfferToken(input.fullName, id);

  return {
    id,
    token,
    fullName: input.fullName.trim(),
    personalEmail: input.personalEmail.trim(),
    phone: input.phone.trim(),
    department: input.department,
    designation: input.designation.trim(),
    joiningDate: input.joiningDate,
    employeeId: input.employeeId || existing?.employeeId || nextEmployeeId,
    role: input.role,
    employmentType: input.employmentType,
    managerId: input.managerId,
    managerName: input.managerName,
    status: existing?.status ?? "DRAFT",
    offer: {
      templateId: input.offerTemplateId,
      content: input.offerLetterContent || template.content,
      emailSubject: input.offerEmailSubject || defaultOfferEmail.subject,
      emailMessage: input.offerEmailMessage || defaultOfferEmail.message,
      sentAt: existing?.offer.sentAt ?? null,
    },
    welcome: {
      subject: input.welcomeEmailSubject || defaultWelcomeEmail.subject,
      message: input.welcomeEmailMessage || defaultWelcomeEmail.message,
      sentAt: existing?.welcome.sentAt ?? null,
    },
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
    acceptedAt: existing?.acceptedAt ?? null,
    declinedAt: existing?.declinedAt ?? null,
    completedAt: existing?.completedAt ?? null,
  };
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
    cache: "no-store",
  });
  const payload = (await response.json().catch(() => ({}))) as {
    error?: string;
  } & T;

  if (!response.ok) {
    throw new Error(payload.error || "The request could not be completed.");
  }

  return payload;
}

export function OnboardingProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const mode: OnboardingMode = isSupabaseConfigured() ? "supabase" : "demo";
  const [onboardings, setOnboardings] = useState<OnboardingEmployee[]>(() =>
    mode === "demo" ? seedOnboardings : [],
  );
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [configurationError, setConfigurationError] = useState<string | null>(
    null,
  );
  const [departments, setDepartments] = useState<Department[]>(() =>
    mode === "demo" ? demoDepartments : [],
  );
  const [managers, setManagers] = useState<OnboardingManagerOption[]>(() =>
    mode === "demo" ? demoManagers : [],
  );
  const onboardingsRef = useRef(onboardings);

  useEffect(() => {
    onboardingsRef.current = onboardings;
  }, [onboardings]);

  const refresh = useCallback(async () => {
    if (mode === "demo") {
      setReady(true);
      return;
    }

    try {
      setError(null);
      const data = await requestJson<{ onboardings: OnboardingEmployee[] }>(
        "/api/onboarding",
      );
      setOnboardings(data.onboardings);
    } catch (loadError) {
      setOnboardings([]);
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Could not load onboarding records.",
      );
    } finally {
      setReady(true);
    }
  }, [mode]);

  useEffect(() => {
    if (mode === "demo") {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as OnboardingEmployee[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            setOnboardings(parsed);
          }
        }
      } catch {
        // Keep the seeded demo data if storage is unavailable.
      }
      setReady(true);
      return;
    }

    void refresh();
  }, [mode, refresh]);

  useEffect(() => {
    if (mode !== "demo" || !ready) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(onboardings));
    } catch {
      // Persistence is best-effort for the demo.
    }
  }, [mode, onboardings, ready]);

  useEffect(() => {
    if (mode !== "supabase") return;

    let cancelled = false;
    const checkConfiguration = async () => {
      try {
        const status = await requestJson<{
          supabase?: {
            serverConfigured?: boolean;
            message?: string | null;
          };
        }>("/api/health");
        if (cancelled) return;
        setConfigurationError(
          status.supabase?.serverConfigured === false
            ? (status.supabase.message ??
                "Supabase server configuration is incomplete.")
            : null,
        );
      } catch {
        if (!cancelled) {
          setConfigurationError(
            "Could not verify Supabase server configuration.",
          );
        }
      }
    };

    void checkConfiguration();
    return () => {
      cancelled = true;
    };
  }, [mode]);

  const loadOptions = useCallback(async () => {
    if (mode !== "supabase") return;

    try {
      const options = await requestJson<{
        departments: string[];
        managers: OnboardingManagerOption[];
      }>("/api/onboarding/options");

      if (options.departments.length > 0) {
        setDepartments(options.departments as Department[]);
      }
      if (options.managers.length > 0) {
        setManagers(options.managers);
      }
    } catch {
      // Fall back to the bundled demo options if the directory is empty.
    }
  }, [mode]);

  useEffect(() => {
    if (mode !== "supabase") return;
    void loadOptions();
  }, [mode, loadOptions]);

  useEffect(() => {
    if (mode !== "supabase") return;

    let unsubscribe: (() => void) | undefined;

    try {
      const supabase = createSupabaseBrowserClient();
      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((event: AuthChangeEvent) => {
        if (event === "SIGNED_OUT") {
          setOnboardings([]);
          setError(null);
          setReady(true);
          return;
        }

        if (event === "SIGNED_IN") {
          void refresh();
          void loadOptions();
        }
      });
      unsubscribe = () => subscription.unsubscribe();
    } catch {
      setConfigurationError("Supabase browser configuration is invalid.");
    }

    return () => unsubscribe?.();
  }, [mode, refresh, loadOptions]);

  const nextEmployeeId = useMemo(
    () => getNextEmployeeId(onboardings),
    [onboardings],
  );

  const saveDraft = useCallback(
    async (input: OnboardingDraftInput, id?: string) => {
      if (mode === "supabase") {
        const data = await requestJson<{ onboarding: OnboardingEmployee }>(
          id ? `/api/onboarding/${id}` : "/api/onboarding",
          {
            method: id ? "PATCH" : "POST",
            body: JSON.stringify(input),
          },
        );
        setOnboardings((previous) =>
          upsertOnboarding(previous, data.onboarding),
        );
        return data.onboarding;
      }

      const existing = id
        ? onboardingsRef.current.find((employee) => employee.id === id)
        : undefined;
      const next = createOnboarding(
        input,
        existing,
        getNextEmployeeId(onboardingsRef.current),
      );

      setOnboardings((previous) => upsertOnboarding(previous, next));
      return next;
    },
    [mode],
  );

  const sendOffer = useCallback(
    async (id: string): Promise<OnboardingActionResult> => {
      if (mode === "supabase") {
        const data = await requestJson<OnboardingActionResult>(
          `/api/onboarding/${id}/offer`,
          { method: "POST" },
        );
        setOnboardings((previous) =>
          upsertOnboarding(previous, data.onboarding),
        );
        return data;
      }

      const now = new Date().toISOString();
      const employee = onboardingsRef.current.find((item) => item.id === id);
      if (!employee) throw new Error("Onboarding record not found.");

      const updated: OnboardingEmployee = {
        ...employee,
        status: employee.status === "DRAFT" ? "OFFER_SENT" : employee.status,
        offer: { ...employee.offer, sentAt: now },
        updatedAt: now,
      };
      setOnboardings((previous) => upsertOnboarding(previous, updated));

      return { onboarding: updated, email: demoEmailResult };
    },
    [mode],
  );

  const acceptOffer = useCallback(
    async (token: string): Promise<PublicOfferEmployee> => {
      if (mode === "supabase") {
        const data = await requestJson<{ onboarding: PublicOfferEmployee }>(
          `/api/onboarding/offer/${encodeURIComponent(token)}/accept`,
          { method: "POST" },
        );
        return data.onboarding;
      }
      const now = new Date().toISOString();
      const employee = onboardingsRef.current.find(
        (item) => item.token === token && item.status === "OFFER_SENT",
      );
      if (!employee) throw new Error("This offer link is not active.");

      const updated: OnboardingEmployee = {
        ...employee,
        status: "OFFER_ACCEPTED",
        acceptedAt: now,
        declinedAt: null,
        updatedAt: now,
      };
      setOnboardings((previous) => upsertOnboarding(previous, updated));
      return {
        fullName: updated.fullName,
        designation: updated.designation,
        department: updated.department,
        joiningDate: updated.joiningDate,
        employmentType: updated.employmentType,
        status: updated.status,
        managerName: updated.managerName,
        offer: updated.offer,
        welcome: { sentAt: updated.welcome.sentAt },
        createdAt: updated.createdAt,
      };
    },
    [mode],
  );

  const declineOffer = useCallback(
    async (token: string): Promise<PublicOfferEmployee> => {
      if (mode === "supabase") {
        const data = await requestJson<{ onboarding: PublicOfferEmployee }>(
          `/api/onboarding/offer/${encodeURIComponent(token)}/decline`,
          { method: "POST" },
        );
        return data.onboarding;
      }

      const now = new Date().toISOString();
      const employee = onboardingsRef.current.find(
        (item) => item.token === token && item.status === "OFFER_SENT",
      );
      if (!employee) throw new Error("This offer link is not active.");

      const updated: OnboardingEmployee = {
        ...employee,
        status: "OFFER_DECLINED",
        declinedAt: now,
        acceptedAt: null,
        updatedAt: now,
      };
      setOnboardings((previous) => upsertOnboarding(previous, updated));
      return {
        fullName: updated.fullName,
        designation: updated.designation,
        department: updated.department,
        joiningDate: updated.joiningDate,
        employmentType: updated.employmentType,
        status: updated.status,
        managerName: updated.managerName,
        offer: updated.offer,
        welcome: { sentAt: updated.welcome.sentAt },
        createdAt: updated.createdAt,
      };
    },
    [mode],
  );

  const sendWelcome = useCallback(
    async (
      id: string,
      email?: { subject: string; message: string },
    ): Promise<OnboardingActionResult> => {
      if (mode === "supabase") {
        const data = await requestJson<OnboardingActionResult>(
          `/api/onboarding/${id}/welcome`,
          {
            method: "POST",
            body: JSON.stringify({
              subject: email?.subject ?? "",
              message: email?.message ?? "",
            }),
          },
        );
        setOnboardings((previous) =>
          upsertOnboarding(previous, data.onboarding),
        );
        return data;
      }

      const now = new Date().toISOString();
      const employee = onboardingsRef.current.find((item) => item.id === id);
      if (!employee) throw new Error("Onboarding record not found.");

      if (
        employee.status !== "OFFER_ACCEPTED" &&
        employee.status !== "WELCOME_SENT"
      ) {
        throw new Error(
          "The welcome email can only be sent after the offer is accepted.",
        );
      }

      const updated: OnboardingEmployee = {
        ...employee,
        status:
          employee.status === "OFFER_ACCEPTED"
            ? "WELCOME_SENT"
            : employee.status,
        welcome: {
          subject: email?.subject ?? employee.welcome.subject,
          message: email?.message ?? employee.welcome.message,
          sentAt: now,
        },
        updatedAt: now,
      };
      setOnboardings((previous) => upsertOnboarding(previous, updated));
      return { onboarding: updated, email: demoEmailResult };
    },
    [mode],
  );

  const updateStatus = useCallback(
    async (id: string, status: OnboardingStatus) => {
      if (mode === "supabase") {
        const data = await requestJson<{ onboarding: OnboardingEmployee }>(
          `/api/onboarding/${id}/status`,
          {
            method: "POST",
            body: JSON.stringify({ status }),
          },
        );
        setOnboardings((previous) =>
          upsertOnboarding(previous, data.onboarding),
        );
        return data.onboarding;
      }

      const now = new Date().toISOString();
      const employee = onboardingsRef.current.find((item) => item.id === id);
      if (!employee) throw new Error("Onboarding record not found.");

      const updated: OnboardingEmployee = {
        ...employee,
        status,
        updatedAt: now,
        declinedAt: status === "DRAFT" ? null : employee.declinedAt,
        completedAt: status === "ACTIVE" ? now : employee.completedAt,
      };
      setOnboardings((previous) => upsertOnboarding(previous, updated));
      return updated;
    },
    [mode],
  );

  const inviteAccount = useCallback(
    async (id: string): Promise<OnboardingActionResult> => {
      if (mode === "supabase") {
        const data = await requestJson<OnboardingActionResult>(
          `/api/onboarding/${id}/invite`,
          {
            method: "POST",
            body: JSON.stringify({}),
          },
        );
        setOnboardings((previous) =>
          upsertOnboarding(previous, data.onboarding),
        );
        return data;
      }

      const now = new Date().toISOString();
      const employee = onboardingsRef.current.find((item) => item.id === id);
      if (!employee) throw new Error("Onboarding record not found.");
      const updated: OnboardingEmployee = {
        ...employee,
        status: "ACCOUNT_PENDING",
        updatedAt: now,
      };
      setOnboardings((previous) => upsertOnboarding(previous, updated));
      return {
        onboarding: updated,
        email: {
          status: "preview",
          message:
            "Demo mode does not create an auth account. Connect Supabase Auth to send real invitations.",
        },
      };
    },
    [mode],
  );

  const createOfferLink = useCallback(
    async (id: string): Promise<OfferLinkResult> => {
      if (mode === "supabase") {
        return requestJson<OfferLinkResult>(
          `/api/onboarding/${id}/offer-link`,
          { method: "POST" },
        );
      }

      const employee = onboardingsRef.current.find((item) => item.id === id);
      if (!employee) throw new Error("Onboarding record not found.");
      return {
        url: `${window.location.origin}/onboarding/offer/${employee.token}`,
        expiresAt: new Date(
          Date.now() + 7 * 24 * 60 * 60 * 1000,
        ).toISOString(),
      };
    },
    [mode],
  );

  const resetDemo = useCallback(() => {
    if (mode === "demo") {
      setOnboardings(seedOnboardings);
    }
  }, [mode]);

  const value = useMemo<OnboardingContextValue>(
    () => ({
      onboardings,
      ready,
      error: configurationError ?? error,
      mode,
      isDemo: mode === "demo",
      nextEmployeeId,
      departments,
      managers,
      refresh,
      saveDraft,
      sendOffer,
      acceptOffer,
      declineOffer,
      sendWelcome,
      updateStatus,
      inviteAccount,
      createOfferLink,
      resetDemo,
    }),
    [
      onboardings,
      ready,
      error,
      configurationError,
      mode,
      nextEmployeeId,
      departments,
      managers,
      refresh,
      saveDraft,
      sendOffer,
      acceptOffer,
      declineOffer,
      sendWelcome,
      updateStatus,
      inviteAccount,
      createOfferLink,
      resetDemo,
    ],
  );

  return (
    <OnboardingContext.Provider value={value}>
      {children}
    </OnboardingContext.Provider>
  );
}

export function useOnboarding() {
  const context = useContext(OnboardingContext);
  if (!context) {
    throw new Error("useOnboarding must be used within OnboardingProvider");
  }
  return context;
}
