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

import { todayAttendance } from "@/lib/mock-data/attendance";
import { secondsBetween } from "@/lib/utils";
import type {
  AttendanceActionState,
  AttendanceStatus,
  VerificationMethod,
} from "@/types";

const STORAGE_KEY = "orbit:attendance:demo:v1";

interface AttendanceContextValue {
  state: AttendanceActionState;
  isReady: boolean;
  isCheckingIn: boolean;
  elapsedSeconds: number;
  workedMinutes: number;
  checkIn: (method?: VerificationMethod) => Promise<void>;
  checkOut: () => void;
  reset: () => void;
}

const AttendanceContext = createContext<AttendanceContextValue | null>(null);

function createSeedState(): AttendanceActionState {
  const rawCheckIn = todayAttendance.checkInAt;
  const isFuture = rawCheckIn ? new Date(rawCheckIn).getTime() > Date.now() : false;
  const fallbackCheckIn = new Date(
    Date.now() - (4 * 3600 + 32 * 60 + 18) * 1000,
  ).toISOString();

  return {
    status: "working",
    checkInAt: isFuture || !rawCheckIn ? fallbackCheckIn : rawCheckIn,
    checkOutAt: null,
    method: (todayAttendance.method ?? "face") as VerificationMethod,
    workMode: todayAttendance.workMode,
  };
}

function createEmptyState(): AttendanceActionState {
  return {
    status: "not-checked-in",
    checkInAt: null,
    checkOutAt: null,
    method: "face",
    workMode: "hybrid",
  };
}

function isAttendanceState(value: unknown): value is AttendanceActionState {
  if (!value || typeof value !== "object") return false;
  const candidate = value as AttendanceActionState;
  const statuses: AttendanceStatus[] = [
    "not-checked-in",
    "working",
    "on-break",
    "checked-out",
    "on-leave",
    "holiday",
  ];
  return statuses.includes(candidate.status);
}

export function AttendanceProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AttendanceActionState>(createSeedState);
  const [isReady, setIsReady] = useState(false);
  const [isCheckingIn, setIsCheckingIn] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const checkInTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    try {
      const stored = window.sessionStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed: unknown = JSON.parse(stored);
        if (isAttendanceState(parsed)) {
          setState(parsed);
        }
      }
    } catch {
      // Session storage can be unavailable; the in-memory seed still works.
    }
    setIsReady(true);
  }, []);

  useEffect(() => {
    if (!isReady) return;
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota / privacy mode failures.
    }
  }, [state, isReady]);

  useEffect(() => {
    if (state.status !== "working") return;
    setNow(Date.now());
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [state.status]);

  useEffect(() => {
    return () => {
      if (checkInTimeout.current) clearTimeout(checkInTimeout.current);
    };
  }, []);

  const checkIn = useCallback((method: VerificationMethod = "face") => {
    setIsCheckingIn(true);
    return new Promise<void>((resolve) => {
      checkInTimeout.current = setTimeout(() => {
        setState({
          status: "working",
          checkInAt: new Date().toISOString(),
          checkOutAt: null,
          method,
          workMode: "hybrid",
        });
        setIsCheckingIn(false);
        setNow(Date.now());
        resolve();
      }, 1100);
    });
  }, []);

  const checkOut = useCallback(() => {
    setState((previous) => {
      if (!previous.checkInAt) return previous;
      return {
        ...previous,
        status: "checked-out",
        checkOutAt: new Date().toISOString(),
      };
    });
  }, []);

  const reset = useCallback(() => {
    setState(createEmptyState());
  }, []);

  const elapsedSeconds = useMemo(() => {
    if (!state.checkInAt) return 0;
    if (state.status === "working") {
      return secondsBetween(state.checkInAt, new Date(now));
    }
    if (state.status === "checked-out" && state.checkOutAt) {
      return secondsBetween(state.checkInAt, state.checkOutAt);
    }
    return 0;
  }, [state.checkInAt, state.checkOutAt, state.status, now]);

  const value = useMemo<AttendanceContextValue>(
    () => ({
      state,
      isReady,
      isCheckingIn,
      elapsedSeconds,
      workedMinutes: Math.floor(elapsedSeconds / 60),
      checkIn,
      checkOut,
      reset,
    }),
    [state, isReady, isCheckingIn, elapsedSeconds, checkIn, checkOut, reset],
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
