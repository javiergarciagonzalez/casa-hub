"use client";

import React, { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  Youtube,
  Search,
  Minimize2,
  Maximize2,
  X,
  Play,
  ExternalLink,
  Flame,
} from "lucide-react";
import { useWallHub } from "@/context/WallHubContext";
import type { YoutubeVideoResult } from "@/lib/youtube-search";

const QUICK_TOPICS = [
  { label: "🍳 Recetas rápidas", q: "recetas rapidas faciles españolas" },
  { label: "🥗 Rápida y saludable", q: "recetas rapidas y saludables" },
  { label: "👶 Para bebés", q: "recetas blw para bebes" },
  { label: "👨‍🍳 Diego Doal", q: "diego doal" },
  { label: "🍳 Cocina con Coqui", q: "cocina con coqui" },
  { label: "🔥 Alfredo Vozmediano", q: "alfredo vozmediano" },
  { label: "🍟 Airfryer", q: "recetas freidora de aire faciles" },
  { label: "📺 Noticias 24h", q: "rtve noticias 24h directo" },
];

export function KitchenYoutubeButton() {
  const { youtube, openYoutube } = useWallHub();

  return (
    <button
      type="button"
      onClick={() => openYoutube()}
      className={`min-h-[44px] min-w-[44px] sm:min-h-[48px] sm:min-w-[48px] px-2.5 sm:px-3.5 rounded-2xl flex items-center justify-center gap-2 border transition-all ${
        youtube.open
          ? "bg-rose-600 text-white border-rose-500 shadow-md shadow-rose-600/25"
          : "bg-rose-500/12 hover:bg-rose-500/20 border-rose-500/25 text-rose-700 dark:text-rose-300"
      }`}
      aria-label="YouTube de cocina"
      title="YouTube de cocina"
    >
      <Youtube className="w-5 h-5" />
      <span className="hidden sm:inline text-sm font-semibold">YouTube</span>
    </button>
  );
}

export function KitchenYoutubeDrawer() {
  const {
    youtube,
    closeYoutube,
    toggleYoutubeMinimized,
    selectYoutubeVideo,
  } = useWallHub();

  const [mounted, setMounted] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const [results, setResults] = useState<YoutubeVideoResult[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const performSearch = useCallback(
    async (q: string, autoPlayFirst = false) => {
      setLoading(true);
      try {
        const url = q.trim()
          ? `/api/youtube/search?q=${encodeURIComponent(q.trim())}`
          : "/api/youtube/search";
        const res = await fetch(url);
        if (res.ok) {
          const data = (await res.json()) as { results: YoutubeVideoResult[] };
          setResults(data.results || []);
          if (autoPlayFirst && data.results && data.results.length > 0) {
            selectYoutubeVideo(data.results[0]);
          }
        }
      } catch {
        // Ignore transient network errors
      } finally {
        setLoading(false);
      }
    },
    [selectYoutubeVideo]
  );

  const lastHandledKeyRef = React.useRef<string>("");

  useEffect(() => {
    if (!youtube.open) {
      lastHandledKeyRef.current = "";
      return;
    }
    const key = `${youtube.open}::${youtube.query}`;
    if (lastHandledKeyRef.current === key) return;
    lastHandledKeyRef.current = key;

    if (youtube.query) {
      setSearchInput(youtube.query);
      void performSearch(youtube.query, !youtube.currentVideo);
    } else if (results.length === 0) {
      void performSearch("", false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [youtube.open, youtube.query]);

  if (!mounted || !youtube.open) return null;

  // Minimized floating PiP corner player (lets you see recipes, timers & shopping simultaneously!)
  if (youtube.minimized && youtube.currentVideo) {
    return createPortal(
      <div className="fixed bottom-4 right-4 z-[70] w-[360px] sm:w-[420px] rounded-3xl overflow-hidden bg-stone-950 text-white border border-white/20 shadow-[0_24px_60px_-10px_rgba(0,0,0,0.75)]">
        <div className="px-3.5 py-2 flex items-center justify-between gap-2 bg-stone-900/95">
          <div className="flex items-center gap-2 min-w-0">
            <Youtube className="w-4 h-4 text-rose-500 shrink-0" />
            <span className="text-xs font-semibold truncate">
              {youtube.currentVideo.title}
            </span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={toggleYoutubeMinimized}
              className="min-h-[40px] min-w-[40px] rounded-xl hover:bg-white/10 flex items-center justify-center"
              aria-label="Ampliar vídeo"
              title="Ampliar"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={closeYoutube}
              className="min-h-[40px] min-w-[40px] rounded-xl hover:bg-white/10 flex items-center justify-center text-rose-400"
              aria-label="Cerrar vídeo"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div className="aspect-video bg-black">
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${youtube.currentVideo.videoId}?autoplay=1&playsinline=1&rel=0`}
            title={youtube.currentVideo.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="w-full h-full border-0"
          />
        </div>
      </div>,
      document.body
    );
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[65] bg-slate-950/60 backdrop-blur-xl flex items-center justify-center p-3 lg:p-6"
      onClick={closeYoutube}
    >
      <div
        className="w-full max-w-6xl max-h-[90dvh] rounded-[32px] bg-white dark:bg-[#0b162c] border border-stone-200/80 dark:border-white/15 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar */}
        <div className="px-5 py-3.5 border-b border-stone-200/80 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-rose-600 text-white flex items-center justify-center shadow-md shadow-rose-600/30">
              <Youtube className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg lg:text-xl font-bold leading-tight">
                YouTube en la Cocina
              </h2>
              <p className="text-xs text-stone-500 dark:text-slate-400">
                Minimiza el reproductor para seguir viendo tus recetas o la compra
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {youtube.currentVideo && (
              <button
                type="button"
                onClick={toggleYoutubeMinimized}
                className="min-h-[48px] px-4 rounded-2xl bg-stone-100 dark:bg-[#162647] hover:bg-stone-200 font-semibold text-sm flex items-center gap-2"
              >
                <Minimize2 className="w-4 h-4" />
                <span>Esquina (PiP)</span>
              </button>
            )}
            <button
              type="button"
              onClick={closeYoutube}
              className="min-h-[48px] min-w-[48px] rounded-2xl bg-stone-100 dark:bg-[#162647] flex items-center justify-center"
              aria-label="Cerrar YouTube"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body optimized for 1180x820 horizontal iPad Air 4 */}
        <div className="flex-1 overflow-y-auto p-4 lg:p-6 space-y-5">
          {/* Search + Quick Topics */}
          <div className="space-y-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void performSearch(searchInput, true);
              }}
              className="flex gap-2.5"
            >
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Busca una receta, canal o pega enlace de YouTube..."
                className="flex-1 min-h-[54px] px-4 rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 text-base"
              />
              <button
                type="submit"
                disabled={loading}
                className="min-h-[54px] px-6 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-base flex items-center gap-2 shrink-0 shadow-md"
              >
                <Search className="w-5 h-5" />
                <span>{loading ? "Buscando..." : "Buscar"}</span>
              </button>
            </form>

            <div className="flex flex-wrap gap-2">
              {QUICK_TOPICS.map((topic) => (
                <button
                  key={topic.label}
                  type="button"
                  onClick={() => {
                    setSearchInput(topic.q);
                    void performSearch(topic.q, false);
                  }}
                  className="min-h-[44px] px-3.5 rounded-2xl bg-stone-100 dark:bg-[#162647] hover:bg-stone-200 text-sm font-semibold transition-colors"
                >
                  {topic.label}
                </button>
              ))}
            </div>
          </div>

          {/* Split View: Active Player Left + Visual Video Cards Right */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {youtube.currentVideo && (
              <div className="lg:col-span-7 space-y-3">
                <div className="aspect-video w-full rounded-3xl overflow-hidden bg-black shadow-lg border border-stone-200/80 dark:border-white/10">
                  <iframe
                    src={`https://www.youtube-nocookie.com/embed/${youtube.currentVideo.videoId}?autoplay=1&playsinline=1&rel=0`}
                    title={youtube.currentVideo.title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="w-full h-full border-0"
                  />
                </div>
                <div className="flex items-start justify-between gap-3 px-1">
                  <div className="min-w-0">
                    <h3 className="text-lg font-bold leading-snug">
                      {youtube.currentVideo.title}
                    </h3>
                    <p className="text-sm text-stone-500">
                      {youtube.currentVideo.channelTitle}
                    </p>
                  </div>
                  <a
                    href={`https://www.youtube.com/watch?v=${youtube.currentVideo.videoId}`}
                    target="_blank"
                    rel="noreferrer"
                    className="min-h-[48px] px-3.5 rounded-xl bg-stone-100 dark:bg-[#162647] text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
                  >
                    <ExternalLink className="w-4 h-4" />
                    Abrir app
                  </a>
                </div>
              </div>
            )}

            <div
              className={
                youtube.currentVideo
                  ? "lg:col-span-5 space-y-2.5 max-h-[52dvh] overflow-y-auto pr-1"
                  : "lg:col-span-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
              }
            >
              {results.map((video) => {
                const isPlaying = youtube.currentVideo?.videoId === video.videoId;
                return (
                  <button
                    key={video.videoId}
                    type="button"
                    onClick={() => selectYoutubeVideo(video)}
                    className={`w-full text-left rounded-2xl border p-2.5 transition-all flex ${
                      youtube.currentVideo ? "items-center gap-3" : "flex-col gap-2.5"
                    } ${
                      isPlaying
                        ? "bg-rose-500/12 border-rose-500/40 ring-1 ring-rose-500/40"
                        : "bg-stone-50 dark:bg-[#0a1326] border-stone-200/80 hover:bg-stone-100"
                    }`}
                  >
                    <div
                      className={`relative rounded-xl overflow-hidden bg-stone-900 shrink-0 ${
                        youtube.currentVideo ? "w-32 aspect-video" : "w-full aspect-video"
                      }`}
                    >
                      <img
                        src={video.thumbnail}
                        alt={video.title}
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded-md bg-black/80 text-white text-[10px] font-bold num-tabular">
                        {video.durationText || "Vídeo"}
                      </span>
                      {!isPlaying && (
                        <span className="absolute inset-0 flex items-center justify-center bg-black/20">
                          <span className="w-10 h-10 rounded-full bg-rose-600/90 text-white flex items-center justify-center shadow-md">
                            <Play className="w-5 h-5 fill-current ml-0.5" />
                          </span>
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1 px-0.5">
                      <p className="font-bold text-sm line-clamp-2 leading-snug">
                        {video.title}
                      </p>
                      <p className="text-xs text-stone-500 mt-1 flex items-center gap-1 truncate">
                        <Flame className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        {video.channelTitle}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
