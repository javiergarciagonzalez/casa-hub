"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

export interface MemberDTO {
  id: number;
  name: string;
  avatar_emoji: string;
  color: string;
  is_pet: number;
  sort_order: number;
  created_at: string;
}

export type ThemeMode = "light" | "dark";

interface AppContextValue {
  theme: ThemeMode;
  toggleTheme: () => void;
  setTheme: (mode: ThemeMode) => void;
  members: MemberDTO[];
  activeMemberId: number | null;
  setActiveMemberId: (id: number | null) => void;
  isAmbientMode: boolean;
  setAmbientMode: (active: boolean) => void;
  settings: Record<string, string>;
  refreshMembers: () => Promise<void>;
  refreshSettings: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

function isWithinTimeRange(now: Date, startStr: string, endStr: string): boolean {
  const [sh, sm] = startStr.split(":").map(Number);
  const [eh, em] = endStr.split(":").map(Number);
  if (Number.isNaN(sh) || Number.isNaN(sm) || Number.isNaN(eh) || Number.isNaN(em)) {
    return false;
  }
  const currentMins = now.getHours() * 60 + now.getMinutes();
  const startMins = sh * 60 + sm;
  const endMins = eh * 60 + em;

  if (startMins <= endMins) {
    return currentMins >= startMins && currentMins < endMins;
  }
  // Crosses midnight (e.g., 21:30 to 07:30)
  return currentMins >= startMins || currentMins < endMins;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>("light");
  const [members, setMembers] = useState<MemberDTO[]>([]);
  const [activeMemberId, setActiveMemberId] = useState<number | null>(null);
  const [isAmbientMode, setAmbientMode] = useState(false);
  const [settings, setSettings] = useState<Record<string, string>>({});
  const manualOverrideRef = useRef(false);

  const applyTheme = useCallback((mode: ThemeMode) => {
    setThemeState(mode);
    if (typeof document !== "undefined") {
      document.documentElement.classList.toggle("dark", mode === "dark");
    }
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem("casahub_theme", mode);
      } catch {
        // Ignore storage errors
      }
    }
  }, []);

  const setTheme = useCallback(
    (mode: ThemeMode) => {
      manualOverrideRef.current = true;
      applyTheme(mode);
    },
    [applyTheme]
  );

  const toggleTheme = useCallback(() => {
    manualOverrideRef.current = true;
    setThemeState((prev) => {
      const next: ThemeMode = prev === "dark" ? "light" : "dark";
      if (typeof document !== "undefined") {
        document.documentElement.classList.toggle("dark", next === "dark");
      }
      if (typeof window !== "undefined") {
        try {
          window.localStorage.setItem("casahub_theme", next);
        } catch {
          // Ignore storage errors
        }
      }
      return next;
    });
  }, []);

  const refreshMembers = useCallback(async () => {
    try {
      const res = await fetch("/api/members");
      if (res.ok) {
        const data = (await res.json()) as MemberDTO[];
        setMembers(data);
      }
    } catch {
      // Ignore transient network errors
    }
  }, []);

  const refreshSettings = useCallback(async () => {
    try {
      const res = await fetch("/api/settings");
      if (res.ok) {
        const data = (await res.json()) as Record<string, string>;
        setSettings(data);
      }
    } catch {
      // Ignore transient network errors
    }
  }, []);

  // Follow system prefers-color-scheme automatically
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const syncSystemTheme = () => {
      if (manualOverrideRef.current) return;
      applyTheme(mq.matches ? "dark" : "light");
    };
    syncSystemTheme();
    mq.addEventListener("change", syncSystemTheme);
    void refreshMembers();
    void refreshSettings();
    return () => mq.removeEventListener("change", syncSystemTheme);
  }, [applyTheme, refreshMembers, refreshSettings]);

  // Auto dark mode check every minute
  useEffect(() => {
    if (settings.auto_dark_enabled !== "true") return;

    const checkAutoDark = () => {
      if (manualOverrideRef.current) return;
      const start = settings.auto_dark_start || "21:30";
      const end = settings.auto_dark_end || "07:30";
      const shouldBeDark = isWithinTimeRange(new Date(), start, end);
      applyTheme(shouldBeDark ? "dark" : "light");
    };

    checkAutoDark();
    const timer = window.setInterval(checkAutoDark, 60_000);
    return () => window.clearInterval(timer);
  }, [settings.auto_dark_enabled, settings.auto_dark_start, settings.auto_dark_end, applyTheme]);

  return (
    <AppContext.Provider
      value={{
        theme,
        toggleTheme,
        setTheme,
        members,
        activeMemberId,
        setActiveMemberId,
        isAmbientMode,
        setAmbientMode,
        settings,
        refreshMembers,
        refreshSettings,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useApp debe usarse dentro de AppProvider");
  }
  return ctx;
}
