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
import { getNextEmployeeId } from "@/lib/onboarding";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

interface OnboardingContextValue {
  onboardings: OnboardingEmployee[];
  ready: boolean;
  error: string | null;
  mode: OnboardingMode;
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
}

const OnboardingContext = createContext<OnboardingContextValue | null>(null);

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

async function apiJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });

  const payload = (await response.json().catch(() => null)) as
    | (T & { error?: string })
    | null;

  if (!response.ok) {
    throw new Error(
      payload?.error ??
        `Request failed (${response.status}). Please try again.`,
    );
  }

  return payload as T;
}

export function OnboardingProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const configured = isSupabaseConfigured();
  const mode: OnboardingMode = "supabase";
  const [onboardings, setOnboardings] = useState<OnboardingEmployee[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(
    configured
      ? null
      : "Supabase is not configured. Connect Supabase to load onboarding records.",
  );
  const [departments, setDepartments] = useState<Department[]>([]);
  const [managers, setManagers] = useState<OnboardingManagerOption[]>([]);
  const [nextEmployeeId, setNextEmployeeId] = useState("EMP001");
  const refreshInFlightRef = useRef<Promise<void> | null>(null);

  const loadLiveData = useCallback(async () => {
    if (!configured) {
      setError(
        "Supabase is not configured. Connect Supabase to load onboarding records.",
      );
      setReady(true);
      return;
    }

    if (refreshInFlightRef.current) {
      return refreshInFlightRef.current;
    }

    const request = (async () => {
      try {
        setError(null);
        const [listResult, optionsResult] = await Promise.allSettled([
          apiJson<{ onboardings: OnboardingEmployee[] }>("/api/onboarding"),
          apiJson<{
            departments: Department[];
            managers: OnboardingManagerOption[];
            nextEmployeeId: string;
          }>("/api/onboarding/options"),
        ]);

        if (listResult.status === "fulfilled") {
          setOnboardings(listResult.value.onboardings);
        } else {
          setOnboardings([]);
          const message =
            listResult.reason instanceof Error
              ? listResult.reason.message
              : "Could not load onboarding records.";
          setError(message);
        }

        if (optionsResult.status === "fulfilled") {
          setDepartments(optionsResult.value.departments);
          setManagers(optionsResult.value.managers);
          setNextEmployeeId(optionsResult.value.nextEmployeeId);
        }
      } finally {
        setReady(true);
        refreshInFlightRef.current = null;
      }
    })();

    refreshInFlightRef.current = request;
    return request;
  }, [configured]);

  useEffect(() => {
    void loadLiveData();

    if (!configured) return;

    const supabase = createSupabaseBrowserClient();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event: AuthChangeEvent) => {
      if (
        event === "SIGNED_IN" ||
        event === "SIGNED_OUT" ||
        event === "TOKEN_REFRESHED" ||
        event === "USER_UPDATED"
      ) {
        void loadLiveData();
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [configured, loadLiveData]);

  const refresh = useCallback(async () => {
    await loadLiveData();
  }, [loadLiveData]);

  const saveDraft = useCallback(
    async (input: OnboardingDraftInput, id?: string) => {
      const { onboarding } = await apiJson<{ onboarding: OnboardingEmployee }>(
        id ? `/api/onboarding/${id}` : "/api/onboarding",
        {
          method: id ? "PATCH" : "POST",
          body: JSON.stringify(input),
        },
      );
      setOnboardings((current) => upsertOnboarding(current, onboarding));
      setNextEmployeeId((currentId) => {
        const nextNumeric =
          Number.parseInt(onboarding.employeeId.replace(/\D/g, ""), 10) + 1;
        const currentNumeric = Number.parseInt(
          currentId.replace(/\D/g, ""),
          10,
        );
        if (Number.isFinite(nextNumeric) && nextNumeric > currentNumeric) {
          return `EMP${String(nextNumeric).padStart(3, "0")}`;
        }
        return currentId;
      });
      return onboarding;
    },
    [],
  );

  const sendOffer = useCallback(async (id: string) => {
    const result = await apiJson<OnboardingActionResult>(
      `/api/onboarding/${id}/offer`,
      { method: "POST" },
    );
    setOnboardings((current) => upsertOnboarding(current, result.onboarding));
    return result;
  }, []);

  const acceptOffer = useCallback(async (token: string) => {
    const { offer } = await apiJson<{ offer: PublicOfferEmployee }>(
      `/api/onboarding/offer/${encodeURIComponent(token)}/accept`,
      { method: "POST" },
    );
    return offer;
  }, []);

  const declineOffer = useCallback(async (token: string) => {
    const { offer } = await apiJson<{ offer: PublicOfferEmployee }>(
      `/api/onboarding/offer/${encodeURIComponent(token)}/decline`,
      { method: "POST" },
    );
    return offer;
  }, []);

  const sendWelcome = useCallback(
    async (id: string, email?: { subject: string; message: string }) => {
      const result = await apiJson<OnboardingActionResult>(
        `/api/onboarding/${id}/welcome`,
        {
          method: "POST",
          body: JSON.stringify(email ?? {}),
        },
      );
      setOnboardings((current) => upsertOnboarding(current, result.onboarding));
      return result;
    },
    [],
  );

  const updateStatus = useCallback(
    async (id: string, status: OnboardingStatus) => {
      const { onboarding } = await apiJson<{ onboarding: OnboardingEmployee }>(
        `/api/onboarding/${id}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({ status }),
        },
      );
      setOnboardings((current) => upsertOnboarding(current, onboarding));
      return onboarding;
    },
    [],
  );

  const inviteAccount = useCallback(async (id: string) => {
    const result = await apiJson<OnboardingActionResult>(
      `/api/onboarding/${id}/invite`,
      { method: "POST" },
    );
    setOnboardings((current) => upsertOnboarding(current, result.onboarding));
    return result;
  }, []);

  const createOfferLink = useCallback(async (id: string) => {
    return apiJson<OfferLinkResult>(`/api/onboarding/${id}/offer-link`, {
      method: "POST",
    });
  }, []);

  const resolvedNextEmployeeId = useMemo(
    () => nextEmployeeId || getNextEmployeeId(onboardings),
    [nextEmployeeId, onboardings],
  );

  const value = useMemo<OnboardingContextValue>(
    () => ({
      onboardings,
      ready,
      error,
      mode,
      nextEmployeeId: resolvedNextEmployeeId,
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
    }),
    [
      onboardings,
      ready,
      error,
      mode,
      resolvedNextEmployeeId,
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
