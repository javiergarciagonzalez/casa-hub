"use client";

import React from "react";
import { Mic, Youtube, Timer } from "lucide-react";
import { useWallHub } from "@/context/WallHubContext";
import { useTimers } from "@/context/TimerContext";

const QUICK_TIMERS = [
  { emoji: "🥚", label: "Huevos", minutes: 10 },
  { emoji: "🍝", label: "Pasta", minutes: 9 },
  { emoji: "🍟", label: "Airfryer", minutes: 15 },
  { emoji: "🍕", label: "Horno", minutes: 20 },
];

export function WallQuickActionsCard() {
  const { setVoiceModalOpen, openYoutube, showWallToast } = useWallHub();
  const { addTimer } = useTimers();

  const handleQuickTimer = (minutes: number, label: string) => {
    addTimer(minutes, label);
    showWallToast({
      title: `Temporizador: ${label} (${minutes} min)`,
      subtitle: "Pantalla mantenida activa con alarma al terminar",
      kind: "timer",
    });
  };

  return (
    <footer className="static lg:sticky lg:bottom-0 z-20 shrink-0 rounded-2xl liquid-glass p-3 lg:px-4 lg:py-0 lg:h-16 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 lg:gap-3">
      {/* Left: Quick Voice & YouTube Actions */}
      <div className="grid grid-cols-2 sm:flex items-center gap-2">
        <button
          type="button"
          onClick={() => setVoiceModalOpen(true)}
          className="min-h-[46px] lg:min-h-[48px] px-3 lg:px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm"
        >
          <Mic className="w-4 h-4 shrink-0" />
          <span className="truncate">Orden por Voz</span>
        </button>

        <button
          type="button"
          onClick={() => openYoutube()}
          className="min-h-[46px] lg:min-h-[48px] px-3 lg:px-4 rounded-xl bg-rose-600 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm"
        >
          <Youtube className="w-4 h-4 shrink-0" />
          <span className="truncate">YouTube Cocina</span>
        </button>
      </div>

      {/* Right: 1-Tap Kitchen Timers */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:flex items-center gap-2">
        <span className="hidden lg:inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-stone-500 mr-1">
          <Timer className="w-4 h-4" />
          Timers:
        </span>
        {QUICK_TIMERS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            onClick={() => handleQuickTimer(preset.minutes, preset.label)}
            className="min-h-[44px] lg:min-h-[48px] px-2.5 lg:px-3.5 rounded-xl bg-stone-100 hover:bg-stone-200 border border-stone-200/80 font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 num-tabular"
          >
            <span>{preset.emoji}</span>
            <span>{preset.label}</span>
            <span className="text-xs text-stone-500">{preset.minutes}m</span>
          </button>
        ))}
      </div>
    </footer>
  );
}
