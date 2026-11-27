"use client";

import React from "react";
import { Mic, Youtube, Sparkles, Timer } from "lucide-react";
import { useWallHub } from "@/context/WallHubContext";
import { useTimers } from "@/context/TimerContext";

const QUICK_TIMERS = [
  { emoji: "🥚", label: "Huevos", minutes: 6 },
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
    <section className="h-full rounded-[30px] bg-white border border-stone-200/80 shadow-sm p-5 lg:p-6 flex flex-col justify-between gap-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-emerald-500" />
          <h2 className="text-lg font-bold">Acciones Rápidas de Cocina</h2>
        </div>
        <span className="text-xs font-semibold text-stone-500">1 toque</span>
      </div>

      {/* 2 Hero Buttons: Voice/Siri & YouTube */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => setVoiceModalOpen(true)}
          className="min-h-[84px] rounded-3xl p-4 bg-gradient-to-br from-emerald-500/20 via-teal-500/15 to-sky-500/20 hover:from-emerald-500/30 hover:to-sky-500/30 border border-emerald-500/35 text-left flex items-center gap-3.5 shadow-sm"
        >
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shrink-0 shadow-md">
            <Mic className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <span className="block font-extrabold text-base leading-tight">
              Orden por Voz
            </span>
            <span className="block text-xs text-stone-600 dark:text-slate-300 mt-0.5 truncate">
              Compra, despensa o IA
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => openYoutube({ query: "recetas faciles rapidas" })}
          className="min-h-[84px] rounded-3xl p-4 bg-gradient-to-br from-rose-500/20 via-orange-500/15 to-amber-500/15 hover:from-rose-500/30 hover:to-amber-500/25 border border-rose-500/35 text-left flex items-center gap-3.5 shadow-sm"
        >
          <div className="w-12 h-12 rounded-2xl bg-rose-600 text-white flex items-center justify-center shrink-0 shadow-md">
            <Youtube className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <span className="block font-extrabold text-base leading-tight">
              YouTube Cocina
            </span>
            <span className="block text-xs text-stone-600 dark:text-slate-300 mt-0.5 truncate">
              Recetas y pantalla esquina
            </span>
          </div>
        </button>
      </div>

      {/* 4 Tactile 1-Tap Kitchen Timers */}
      <div>
        <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-stone-500 mb-2">
          <Timer className="w-3.5 h-3.5" />
          <span>Temporizadores instantáneos</span>
        </div>
        <div className="grid grid-cols-4 gap-2.5">
          {QUICK_TIMERS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => handleQuickTimer(preset.minutes, preset.label)}
              className="min-h-[74px] rounded-2xl bg-stone-50 dark:bg-[#0a1326] hover:bg-stone-100 border border-stone-200/80 p-2 flex flex-col items-center justify-center gap-0.5 text-center shadow-sm"
            >
              <span className="text-2xl leading-none">{preset.emoji}</span>
              <span className="text-xs font-bold mt-1 truncate max-w-full">
                {preset.label}
              </span>
              <span className="text-[11px] font-semibold text-stone-500 num-tabular">
                {preset.minutes} min
              </span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
