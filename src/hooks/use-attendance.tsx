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
  AttendanceLogRecord,
  AttendanceSummaryMetrics,
} from "@/lib/attendance-utils";
import type { AttendanceWorkMode } from "@/lib/validation/attendance";
import { secondsBetween } from "@/lib/utils";

export interface LiveAttendanceState {
  status: "not-checked-in" | "working" | "checked-out";
  checkInAt: string | null;
  checkOutAt: string | null;
  workMode: AttendanceWorkMode;
  workDate: string | null;
}

interface AttendanceApiPayload {
  activeSession: AttendanceLogRecord | null;
  latestCompletedToday: AttendanceLogRecord | null;
  history: AttendanceLogRecord[];
  summary: AttendanceSummaryMetrics;
  defaultWorkMode: AttendanceWorkMode;
  error?: string;
}

interface AttendanceContextValue {
  state: LiveAttendanceState;
  activeSession: AttendanceLogRecord | null;
  latestCompletedToday: AttendanceLogRecord | null;
  history: AttendanceLogRecord[];
  summary: AttendanceSummaryMetrics | null;
  defaultWorkMode: AttendanceWorkMode;
  isReady: boolean;
  isLoading: boolean;
  isCheckingIn: boolean;
  isCheckingOut: boolean;
  error: string | null;
  elapsedSeconds: number;
  workedMinutes: number;
  refresh: () => Promise<void>;
  checkIn: (workMode?: AttendanceWorkMode, notes?: string) => Promise<void>;
  checkOut: (notes?: string) => Promise<void>;
}

const AttendanceContext = createContext<AttendanceContextValue | null>(null);

export function AttendanceProvider({ children }: { children: React.ReactNode }) {
  const [activeSession, setActiveSession] =
    useState<AttendanceLogRecord | null>(null);
  const [latestCompletedToday, setLatestCompletedToday] =
    useState<AttendanceLogRecord | null>(null);
  const [history, setHistory] = useState<AttendanceLogRecord[]>([]);
  const [summary, setSummary] = useState<AttendanceSummaryMetrics | null>(null);
  const [defaultWorkMode, setDefaultWorkMode] =
    useState<AttendanceWorkMode>("office");
  const [isReady, setIsReady] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isCheckingIn, setIsCheckingIn] = useState(false);
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const mutationInFlightRef = useRef(false);

  const refresh = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await fetch("/api/attendance/me?days=30&limit=30", {
        cache: "no-store",
      });
      const payload = (await response.json().catch(() => ({}))) as Partial<
        AttendanceApiPayload
      >;

      if (response.status === 401) {
        // Not authenticated (e.g., on auth routes)
        setActiveSession(null);
        setLatestCompletedToday(null);
        setHistory([]);
        setSummary(null);
        setError(null);
        return;
      }

      if (!response.ok) {
        setError(
          payload.error ?? "Could not load your attendance status right now.",
        );
        return;
      }

      setActiveSession(payload.activeSession ?? null);
      setLatestCompletedToday(payload.latestCompletedToday ?? null);
      setHistory(Array.isArray(payload.history) ? payload.history : []);
      setSummary(payload.summary ?? null);
      if (payload.defaultWorkMode) {
        setDefaultWorkMode(payload.defaultWorkMode);
      }
      setError(null);
    } catch {
      setError("Could not reach the attendance service.");
    } finally {
      setIsLoading(false);
      setIsReady(true);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!activeSession) return;
    setNow(Date.now());
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [activeSession]);

  const checkIn = useCallback(
    async (workMode?: AttendanceWorkMode, notes?: string) => {
      if (mutationInFlightRef.current) return;
      mutationInFlightRef.current = true;
      setIsCheckingIn(true);
      setError(null);

      try {
        const response = await fetch("/api/attendance/check-in", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...(workMode ? { workMode } : {}),
            ...(notes?.trim() ? { notes: notes.trim() } : {}),
          }),
        });
        const payload = (await response.json().catch(() => ({}))) as {
          session?: AttendanceLogRecord;
          error?: string;
        };

        if (!response.ok || !payload.session) {
          const message =
            payload.error ?? "Could not record your web check-in.";
          setError(message);
          throw new Error(message);
        }

        setActiveSession(payload.session);
        setNow(Date.now());
        await refresh();
      } finally {
        mutationInFlightRef.current = false;
        setIsCheckingIn(false);
      }
    },
    [refresh],
  );

  const checkOut = useCallback(
    async (notes?: string) => {
      if (mutationInFlightRef.current) return;
      mutationInFlightRef.current = true;
      setIsCheckingOut(true);
      setError(null);

      try {
        const response = await fetch("/api/attendance/check-out", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...(notes?.trim() ? { notes: notes.trim() } : {}),
          }),
        });
        const payload = (await response.json().catch(() => ({}))) as {
          session?: AttendanceLogRecord;
          error?: string;
        };

        if (!response.ok || !payload.session) {
          const message =
            payload.error ?? "Could not record your web check-out.";
          setError(message);
          throw new Error(message);
        }

        setActiveSession(null);
        setLatestCompletedToday(payload.session);
        await refresh();
      } finally {
        mutationInFlightRef.current = false;
        setIsCheckingOut(false);
      }
    },
    [refresh],
  );

  const state = useMemo<LiveAttendanceState>(() => {
    if (activeSession) {
      return {
        status: "working",
        checkInAt: activeSession.checkInAt,
        checkOutAt: null,
        workMode: activeSession.workMode,
        workDate: activeSession.workDate,
      };
    }
    if (latestCompletedToday) {
      return {
        status: "checked-out",
        checkInAt: latestCompletedToday.checkInAt,
        checkOutAt: latestCompletedToday.checkOutAt,
        workMode: latestCompletedToday.workMode,
        workDate: latestCompletedToday.workDate,
      };
    }
    return {
      status: "not-checked-in",
      checkInAt: null,
      checkOutAt: null,
      workMode: defaultWorkMode,
      workDate: summary?.todayWorkDate ?? null,
    };
  }, [activeSession, latestCompletedToday, defaultWorkMode, summary?.todayWorkDate]);

  const elapsedSeconds = useMemo(() => {
    if (state.status === "working" && state.checkInAt) {
      return secondsBetween(state.checkInAt, new Date(now));
    }
    if (state.status === "checked-out" && state.checkInAt && state.checkOutAt) {
      return secondsBetween(state.checkInAt, state.checkOutAt);
    }
    return 0;
  }, [state.status, state.checkInAt, state.checkOutAt, now]);

  const value = useMemo<AttendanceContextValue>(
    () => ({
      state,
      activeSession,
      latestCompletedToday,
      history,
      summary,
      defaultWorkMode,
      isReady,
      isLoading,
      isCheckingIn,
      isCheckingOut,
      error,
      elapsedSeconds,
      workedMinutes: Math.floor(elapsedSeconds / 60),
      refresh,
      checkIn,
      checkOut,
    }),
    [
      state,
      activeSession,
      latestCompletedToday,
      history,
      summary,
      defaultWorkMode,
      isReady,
      isLoading,
      isCheckingIn,
      isCheckingOut,
      error,
      elapsedSeconds,
      refresh,
      checkIn,
      checkOut,
    ],
  );

  return (
    <AttendanceContext.Provider value={value}>
      {children}
    </AttendanceContext.Provider>
  );
}

export function useAttendance() {
  const context = useContext(AttendanceContext);
  if (!context) {
    throw new Error("useAttendance must be used within AttendanceProvider");
  }
  return context;
}
