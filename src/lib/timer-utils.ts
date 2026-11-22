export interface KitchenTimer {
  id: string;
  label: string;
  durationSeconds: number;
  remainingSeconds: number;
  endAtMs: number | null;
  status: "running" | "paused" | "finished";
}

export function computeRemainingSeconds(endAtMs: number | null, nowMs: number): number {
  if (endAtMs === null) return 0;
  return Math.max(0, Math.ceil((endAtMs - nowMs) / 1000));
}

export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;

  if (hours > 0) {
    return `${hours}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}
