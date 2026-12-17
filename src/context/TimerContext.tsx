"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { computeRemainingSeconds, type KitchenTimer } from "@/lib/timer-utils";

export type { KitchenTimer };

interface TimerContextValue {
  timers: KitchenTimer[];
  isDrawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  addTimer: (minutes: number, label?: string) => void;
  addSecondsTimer: (seconds: number, label?: string) => void;
  togglePause: (id: string) => void;
  addOneMinute: (id: string) => void;
  resetTimer: (id: string) => void;
  removeTimer: (id: string) => void;
  dismissFinished: (id: string) => void;
}

const STORAGE_KEY = "casahub_timers";

const TimerContext = createContext<TimerContextValue | undefined>(undefined);

let sharedAudioCtx: AudioContext | null = null;

function getSharedAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  return sharedAudioCtx;
}

export function unlockKitchenAudio(): void {
  try {
    const ctx = getSharedAudioContext();
    if (!ctx) return;
    if (ctx.state === "suspended") {
      void ctx.resume();
    }
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.01);
  } catch {
    // Ignore audio unlock errors
  }
}

export function playKitchenChime(): void {
  if (typeof window === "undefined") return;
  try {
    const ctx = getSharedAudioContext();
    if (!ctx) return;
    if (ctx.state === "suspended") {
      void ctx.resume();
    }

    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6
    const now = ctx.currentTime;

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now + idx * 0.16);

      gain.gain.setValueAtTime(0.001, now + idx * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.38, now + idx * 0.16 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.16 + 0.45);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.16);
      osc.stop(now + idx * 0.16 + 0.48);
    });
  } catch {
    // Ignore Web Audio errors if blocked by browser autoplay policy
  }
}

export function TimerProvider({ children }: { children: React.ReactNode }) {
  const [timers, setTimers] = useState<KitchenTimer[]>([]);
  const [isDrawerOpen, setDrawerOpen] = useState(false);
  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);
  const loadedRef = useRef(false);
  const notifiedIdsRef = useRef<Set<string>>(new Set());

  // Load persisted timers
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as KitchenTimer[];
        if (Array.isArray(parsed)) {
          const now = Date.now();
          const hydrated = parsed.map((t) => {
            if (t.status === "running" && t.endAtMs !== null) {
              const rem = computeRemainingSeconds(t.endAtMs, now);
              return rem === 0
                ? { ...t, remainingSeconds: 0, endAtMs: null, status: "finished" as const }
                : { ...t, remainingSeconds: rem };
            }
            return t;
          });
          setTimers(hydrated);
        }
      }
    } catch {
      // Ignore invalid JSON
    } finally {
      loadedRef.current = true;
    }
  }, []);

  // Persist timers
  useEffect(() => {
    if (!loadedRef.current) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(timers));
    } catch {
      // Ignore storage errors
    }
  }, [timers]);

  // Tick every 300ms
  useEffect(() => {
    const hasRunning = timers.some((t) => t.status === "running");
    if (!hasRunning) return;

    const interval = window.setInterval(() => {
      const now = Date.now();
      let justFinished = false;

      setTimers((prev) =>
        prev.map((t) => {
          if (t.status !== "running") return t;
          const rem = computeRemainingSeconds(t.endAtMs, now);
          if (rem <= 0) {
            justFinished = true;
            return {
              ...t,
              remainingSeconds: 0,
              endAtMs: null,
              status: "finished",
            };
          }
          if (rem !== t.remainingSeconds) {
            return { ...t, remainingSeconds: rem };
          }
          return t;
        })
      );

      if (justFinished) {
        playKitchenChime();
      }
    }, 300);

    return () => window.clearInterval(interval);
  }, [timers]);

  // Repeat chime every 2.6s while any timer is finished + send Telegram backup notification once
  useEffect(() => {
    const finished = timers.filter((t) => t.status === "finished");
    if (finished.length === 0) return;

    for (const t of finished) {
      if (!notifiedIdsRef.current.has(t.id)) {
        notifiedIdsRef.current.add(t.id);
        fetch("/api/timers/notify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ label: t.label }),
        }).catch(() => {});
      }
    }

    const repeatId = window.setInterval(() => {
      playKitchenChime();
    }, 2600);

    return () => window.clearInterval(repeatId);
  }, [timers]);

  // Screen Wake Lock while at least 1 timer is running
  useEffect(() => {
    const hasRunning = timers.some((t) => t.status === "running");
    const nav = typeof navigator !== "undefined" ? (navigator as unknown as { wakeLock?: { request: (type: "screen") => Promise<{ release: () => Promise<void> }> } }) : null;

    if (hasRunning && nav?.wakeLock && !wakeLockRef.current) {
      nav.wakeLock
        .request("screen")
        .then((sentinel) => {
          wakeLockRef.current = sentinel;
        })
        .catch(() => {
          // Ignore WakeLock errors
        });
    } else if (!hasRunning && wakeLockRef.current) {
      wakeLockRef.current.release().catch(() => {});
      wakeLockRef.current = null;
    }
  }, [timers]);

  const addSecondsTimer = useCallback((seconds: number, label?: string) => {
    const safeSeconds = Math.max(1, Math.round(seconds));
    const now = Date.now();
    const minsDisplay = Math.round(safeSeconds / 60);
    const defaultLabel =
      safeSeconds >= 60 ? `Temporizador ${minsDisplay}m` : `Temporizador ${safeSeconds}s`;

    const newTimer: KitchenTimer = {
      id: `${now}-${Math.random().toString(36).slice(2, 7)}`,
      label: label?.trim() || defaultLabel,
      durationSeconds: safeSeconds,
      remainingSeconds: safeSeconds,
      endAtMs: now + safeSeconds * 1000,
      status: "running",
    };

    setTimers((prev) => [newTimer, ...prev]);
  }, []);

  const addTimer = useCallback(
    (minutes: number, label?: string) => {
      addSecondsTimer(Math.max(1, minutes) * 60, label);
    },
    [addSecondsTimer]
  );

  const togglePause = useCallback((id: string) => {
    const now = Date.now();
    setTimers((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t;
        if (t.status === "running") {
          const rem = computeRemainingSeconds(t.endAtMs, now);
          return {
            ...t,
            remainingSeconds: rem,
            endAtMs: null,
            status: "paused",
          };
        }
        if (t.status === "paused") {
          return {
            ...t,
            endAtMs: now + t.remainingSeconds * 1000,
            status: "running",
          };
        }
        return t;
      })
    );
  }, []);

  const addOneMinute = useCallback((id: string) => {
    const now = Date.now();
    setTimers((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t;
        const nextRem = t.remainingSeconds + 60;
        return {
          ...t,
          durationSeconds: t.durationSeconds + 60,
          remainingSeconds: nextRem,
          endAtMs: t.status === "running" ? now + nextRem * 1000 : t.endAtMs,
          status: t.status === "finished" ? "running" : t.status,
        };
      })
    );
  }, []);

  const resetTimer = useCallback((id: string) => {
    const now = Date.now();
    setTimers((prev) =>
      prev.map((t) =>
        t.id === id
          ? {
              ...t,
              remainingSeconds: t.durationSeconds,
              endAtMs: now + t.durationSeconds * 1000,
              status: "running",
            }
          : t
      )
    );
  }, []);

  const removeTimer = useCallback((id: string) => {
    setTimers((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const dismissFinished = useCallback((id: string) => {
    setTimers((prev) => prev.filter((t) => t.id !== id));
  }, []);

  return (
    <TimerContext.Provider
      value={{
        timers,
        isDrawerOpen,
        setDrawerOpen,
        addTimer,
        addSecondsTimer,
        togglePause,
        addOneMinute,
        resetTimer,
        removeTimer,
        dismissFinished,
      }}
    >
      {children}
    </TimerContext.Provider>
  );
}

export function useTimers(): TimerContextValue {
  const ctx = useContext(TimerContext);
  if (!ctx) {
    throw new Error("useTimers debe usarse dentro de TimerProvider");
  }
  return ctx;
}
