"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { CheckCircle2, Sparkles, Timer, Youtube, X } from "lucide-react";
import { useTimers } from "@/context/TimerContext";
import { useApp } from "@/context/AppContext";
import { VisualProductThumb } from "@/components/VisualProductThumb";
import type { WallEvent } from "@/lib/wall-events";
import type { YoutubeVideoResult } from "@/lib/youtube-search";

export interface ActiveYoutubeState {
  open: boolean;
  minimized: boolean;
  query: string;
  currentVideo: YoutubeVideoResult | null;
}

interface WallToast {
  id: string;
  title: string;
  subtitle?: string;
  imageUrl?: string | null;
  kind: "voice" | "timer" | "youtube";
}

interface WallHubContextValue {
  voiceModalOpen: boolean;
  setVoiceModalOpen: (open: boolean) => void;
  youtube: ActiveYoutubeState;
  openYoutube: (opts?: { query?: string; video?: YoutubeVideoResult }) => void;
  closeYoutube: () => void;
  toggleYoutubeMinimized: () => void;
  selectYoutubeVideo: (video: YoutubeVideoResult) => void;
  showWallToast: (toast: Omit<WallToast, "id">) => void;
  sseConnected: boolean;
}

const WallHubContext = createContext<WallHubContextValue | undefined>(undefined);

export function WallHubProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { addSecondsTimer, timers, removeTimer, dismissFinished } = useTimers();
  const { setAmbientMode } = useApp();

  const [mounted, setMounted] = useState(false);
  const [sseConnected, setSseConnected] = useState(false);
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);
  const [toast, setToast] = useState<WallToast | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [youtube, setYoutube] = useState<ActiveYoutubeState>({
    open: false,
    minimized: false,
    query: "",
    currentVideo: null,
  });

  const timersRef = useRef(timers);
  timersRef.current = timers;

  useEffect(() => {
    setMounted(true);
  }, []);

  const showWallToast = useCallback((input: Omit<WallToast, "id">) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({
      ...input,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 6500);
  }, []);

  const openYoutube = useCallback(
    (opts?: { query?: string; video?: YoutubeVideoResult }) => {
      setAmbientMode(false);
      setYoutube((prev) => ({
        open: true,
        minimized: false,
        query: opts?.query !== undefined ? opts.query : prev.query,
        currentVideo: opts?.video !== undefined ? opts.video : prev.currentVideo,
      }));
    },
    [setAmbientMode]
  );

  const closeYoutube = useCallback(() => {
    setYoutube((prev) => ({ ...prev, open: false, minimized: false }));
  }, []);

  const toggleYoutubeMinimized = useCallback(() => {
    setYoutube((prev) => ({ ...prev, minimized: !prev.minimized }));
  }, []);

  const selectYoutubeVideo = useCallback((video: YoutubeVideoResult) => {
    setYoutube((prev) => ({ ...prev, open: true, currentVideo: video }));
  }, []);

  // Live SSE Subscription for Wall iPad
  useEffect(() => {
    if (typeof window === "undefined" || typeof EventSource === "undefined") return;

    const es = new EventSource("/api/events");

    es.addEventListener("connected", () => {
      setSseConnected(true);
    });

    es.onerror = () => {
      setSseConnected(false);
    };

    es.addEventListener("wall", (ev: MessageEvent) => {
      try {
        const wallEvent = JSON.parse(ev.data) as WallEvent;
        setAmbientMode(false);

        if (wallEvent.type === "data_updated" || wallEvent.type === "voice_toast") {
          router.refresh();
          window.dispatchEvent(new CustomEvent("casahub:voice-updated", { detail: wallEvent }));
          if (wallEvent.title) {
            showWallToast({
              title: wallEvent.title,
              subtitle: wallEvent.subtitle,
              imageUrl: wallEvent.imageUrl,
              kind: "voice",
            });
          }
        } else if (wallEvent.type === "timer_start") {
          const secs = Number(wallEvent.payload?.seconds ?? 300);
          const label =
            typeof wallEvent.payload?.label === "string"
              ? wallEvent.payload.label
              : "Temporizador";
          addSecondsTimer(secs, label);
          showWallToast({
            title: wallEvent.title || `Temporizador: ${label}`,
            subtitle: wallEvent.subtitle,
            kind: "timer",
          });
        } else if (wallEvent.type === "timer_clear") {
          for (const t of timersRef.current) {
            if (t.status === "finished") {
              dismissFinished(t.id);
            } else {
              removeTimer(t.id);
            }
          }
          showWallToast({
            title: wallEvent.title || "Temporizadores detenidos",
            kind: "timer",
          });
        } else if (wallEvent.type === "youtube_play") {
          const video = wallEvent.payload?.video as YoutubeVideoResult | undefined;
          const query =
            typeof wallEvent.payload?.query === "string" ? wallEvent.payload.query : "";
          setYoutube({
            open: true,
            minimized: false,
            query,
            currentVideo: video ?? null,
          });
          showWallToast({
            title: wallEvent.title || "Abriendo YouTube en cocina",
            subtitle: video?.title || query,
            imageUrl: video?.thumbnail ?? null,
            kind: "youtube",
          });
        } else if (wallEvent.type === "navigate") {
          const href =
            typeof wallEvent.payload?.href === "string" ? wallEvent.payload.href : "/";
          router.push(href);
          if (wallEvent.title) {
            showWallToast({
              title: wallEvent.title,
              kind: "voice",
            });
          }
        } else if (wallEvent.type === "ambient_mode") {
          const active = Boolean(wallEvent.payload?.active ?? true);
          setAmbientMode(active);
        }
      } catch {
        // Ignore malformed event
      }
    });

    return () => {
      es.close();
    };
  }, [addSecondsTimer, dismissFinished, removeTimer, router, setAmbientMode, showWallToast]);

  return (
    <WallHubContext.Provider
      value={{
        voiceModalOpen,
        setVoiceModalOpen,
        youtube,
        openYoutube,
        closeYoutube,
        toggleYoutubeMinimized,
        selectYoutubeVideo,
        showWallToast,
        sseConnected,
      }}
    >
      {children}

      {/* XXL Dynamic Island Wall Toast (readable from 3m away on iPad Air 4) */}
      {mounted &&
        toast &&
        createPortal(
          <div className="fixed top-4 inset-x-4 z-[80] flex justify-center pointer-events-none">
            <div className="pointer-events-auto max-w-2xl w-full rounded-[28px] bg-stone-900/95 dark:bg-[#0d1b36]/95 text-white backdrop-blur-2xl border border-white/20 shadow-[0_24px_60px_-12px_rgba(0,0,0,0.65)] px-5 py-4 flex items-center gap-4">
              {toast.imageUrl ? (
                <VisualProductThumb
                  name={toast.title}
                  imageUrl={toast.imageUrl}
                  size="md"
                />
              ) : (
                <div
                  className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 ${
                    toast.kind === "youtube"
                      ? "bg-rose-600 text-white"
                      : toast.kind === "timer"
                        ? "bg-amber-500 text-stone-950"
                        : "bg-gradient-to-br from-emerald-400 to-sky-500 text-white"
                  }`}
                >
                  {toast.kind === "youtube" ? (
                    <Youtube className="w-7 h-7" />
                  ) : toast.kind === "timer" ? (
                    <Timer className="w-7 h-7" />
                  ) : (
                    <CheckCircle2 className="w-7 h-7" />
                  )}
                </div>
              )}

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Oye Siri · CasaHub en vivo</span>
                </div>
                <p className="text-lg lg:text-xl font-bold leading-snug truncate">
                  {toast.title}
                </p>
                {toast.subtitle && (
                  <p className="text-sm text-slate-300 truncate">{toast.subtitle}</p>
                )}
              </div>

              <button
                type="button"
                onClick={() => setToast(null)}
                className="min-h-[48px] min-w-[48px] rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white shrink-0"
                aria-label="Cerrar notificación"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>,
          document.body
        )}
    </WallHubContext.Provider>
  );
}

export function useWallHub(): WallHubContextValue {
  const ctx = useContext(WallHubContext);
  if (!ctx) {
    throw new Error("useWallHub debe usarse dentro de WallHubProvider");
  }
  return ctx;
}
