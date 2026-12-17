"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Timer, Play, Pause, RotateCcw, Trash2, Plus, X, BellRing } from "lucide-react";
import { useTimers } from "@/context/TimerContext";
import { formatCountdown } from "@/lib/timer-utils";

const PRESET_MINUTES = [3, 5, 10, 15, 20, 30];

export function ActiveTimersBar() {
  const {
    timers,
    isDrawerOpen,
    setDrawerOpen,
    addTimer,
    togglePause,
    addOneMinute,
    resetTimer,
    removeTimer,
    dismissFinished,
  } = useTimers();

  const [mounted, setMounted] = useState(false);
  const [customLabel, setCustomLabel] = useState("");
  const [customMinutes, setCustomMinutes] = useState("10");

  useEffect(() => {
    setMounted(true);
  }, []);

  const finishedTimers = timers.filter((t) => t.status === "finished");
  const runningTimers = timers.filter((t) => t.status === "running");
  const nextRunning = [...runningTimers].sort(
    (a, b) => a.remainingSeconds - b.remainingSeconds
  )[0];

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const mins = Number(customMinutes);
    if (!Number.isFinite(mins) || mins <= 0) return;
    addTimer(mins, customLabel);
    setCustomLabel("");
  };

  return (
    <>
      {/* Header Pill */}
      {finishedTimers.length > 0 ? (
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="min-h-[44px] sm:min-h-[48px] px-2.5 sm:px-3.5 rounded-xl bg-rose-600 text-white font-semibold text-xs sm:text-sm flex items-center gap-1.5 sm:gap-2 animate-pulse shadow-sm"
        >
          <BellRing className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
          <span className="truncate max-w-[85px] sm:max-w-[140px]">
            ¡Listo! {finishedTimers[0].label}
          </span>
        </button>
      ) : nextRunning ? (
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="min-h-[44px] sm:min-h-[48px] px-2.5 sm:px-3.5 rounded-xl bg-stone-900 text-white dark:bg-[#B6EADA] dark:text-[#060b19] font-semibold text-xs sm:text-sm flex items-center gap-1.5 sm:gap-2 shadow-sm"
        >
          <Timer className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
          <span className="num-tabular">{formatCountdown(nextRunning.remainingSeconds)}</span>
          {timers.length > 1 && (
            <span className="px-1.5 py-0.5 text-xs rounded-md bg-white/20 dark:bg-[#060b19]/15 num-tabular">
              +{timers.length - 1}
            </span>
          )}
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="min-h-[44px] min-w-[44px] sm:min-h-[48px] px-2.5 sm:px-3 rounded-xl bg-stone-100 text-stone-700 hover:bg-stone-200 transition-colors flex items-center justify-center gap-2 text-sm font-medium"
          aria-label="Abrir temporizadores"
        >
          <Timer className="w-5 h-5" />
          <span className="hidden sm:inline">Timers</span>
        </button>
      )}

      {/* Drawer / Modal */}
      {mounted &&
        isDrawerOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[90] bg-black/50 backdrop-blur-sm flex justify-end"
            onClick={() => setDrawerOpen(false)}
          >
          <div
            className="w-full max-w-md bg-white h-full shadow-2xl border-l border-stone-200/80 flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5 border-b border-stone-200/80 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Timer className="w-6 h-6" />
                <h2 className="text-xl font-bold">Temporizadores de Cocina</h2>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="min-h-[48px] min-w-[48px] rounded-xl bg-stone-100 flex items-center justify-center"
                aria-label="Cerrar temporizadores"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-6">
              {/* Presets */}
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-stone-500 mb-2.5">
                  Inicio rápido (1 toque)
                </p>
                <div className="grid grid-cols-3 gap-2.5">
                  {PRESET_MINUTES.map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => addTimer(mins)}
                      className="min-h-[52px] rounded-2xl bg-stone-100 hover:bg-stone-200 font-semibold text-base num-tabular transition-colors"
                    >
                      {mins} min
                    </button>
                  ))}
                </div>
              </div>

              {/* Custom Form */}
              <form onSubmit={handleCustomSubmit} className="space-y-2.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                  Personalizado
                </p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={customLabel}
                    onChange={(e) => setCustomLabel(e.target.value)}
                    placeholder="Ej: Pasta, Horno..."
                    className="flex-1 min-h-[48px] px-3.5 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 text-sm"
                  />
                  <input
                    type="number"
                    min={1}
                    max={240}
                    value={customMinutes}
                    onChange={(e) => setCustomMinutes(e.target.value)}
                    className="w-20 min-h-[48px] px-3 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 text-sm text-center num-tabular"
                    aria-label="Minutos"
                  />
                  <button
                    type="submit"
                    className="min-h-[48px] min-w-[48px] px-4 rounded-xl btn-primary font-semibold flex items-center justify-center"
                    aria-label="Añadir temporizador"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>
              </form>

              {/* Active List */}
              <div className="space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                  Activos ({timers.length})
                </p>

                {timers.length === 0 ? (
                  <div className="rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 p-6 text-center text-sm text-stone-500">
                    No hay temporizadores activos. Toca una duración arriba para empezar.
                  </div>
                ) : (
                  timers.map((timer) => {
                    const progress =
                      timer.durationSeconds > 0
                        ? Math.round(
                            ((timer.durationSeconds - timer.remainingSeconds) /
                              timer.durationSeconds) *
                              100
                          )
                        : 100;
                    const isFinished = timer.status === "finished";

                    return (
                      <div
                        key={timer.id}
                        className={`rounded-2xl border p-4 space-y-3 ${
                          isFinished
                            ? "bg-rose-500/15 border-rose-500 animate-pulse"
                            : "bg-stone-50 dark:bg-[#0a1326] border-stone-200/80"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-base truncate">
                            {timer.label}
                          </span>
                          <span className="text-3xl font-bold num-tabular">
                            {formatCountdown(timer.remainingSeconds)}
                          </span>
                        </div>

                        <div className="h-2 rounded-full bg-stone-200 dark:bg-[#162647] overflow-hidden">
                          <div
                            className={`h-full transition-all ${
                              isFinished
                                ? "bg-rose-500"
                                : "bg-stone-900 dark:bg-[#B6EADA]"
                            }`}
                            style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
                          />
                        </div>

                        {isFinished ? (
                          <button
                            type="button"
                            onClick={() => dismissFinished(timer.id)}
                            className="w-full min-h-[48px] rounded-xl bg-rose-600 text-white font-semibold text-sm flex items-center justify-center gap-2"
                          >
                            <BellRing className="w-5 h-5" />
                            Parar alarma
                          </button>
                        ) : (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => togglePause(timer.id)}
                              className="flex-1 min-h-[48px] rounded-xl bg-white dark:bg-[#162647] border border-stone-200/80 font-medium text-sm flex items-center justify-center gap-1.5"
                            >
                              {timer.status === "running" ? (
                                <>
                                  <Pause className="w-4 h-4" /> Pausar
                                </>
                              ) : (
                                <>
                                  <Play className="w-4 h-4" /> Reanudar
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => addOneMinute(timer.id)}
                              className="min-h-[48px] px-3 rounded-xl bg-white dark:bg-[#162647] border border-stone-200/80 font-semibold text-sm num-tabular"
                            >
                              +1m
                            </button>
                            <button
                              type="button"
                              onClick={() => resetTimer(timer.id)}
                              className="min-h-[48px] min-w-[48px] rounded-xl bg-white dark:bg-[#162647] border border-stone-200/80 flex items-center justify-center"
                              aria-label="Reiniciar"
                            >
                              <RotateCcw className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeTimer(timer.id)}
                              className="min-h-[48px] min-w-[48px] rounded-xl bg-white dark:bg-[#162647] border border-stone-200/80 text-rose-600 flex items-center justify-center"
                              aria-label="Eliminar"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>,
          document.body
        )}
      {/* Full-screen Kitchen Alarm Overlay visible from 4m away */}
      {mounted &&
        finishedTimers.length > 0 &&
        createPortal(
          <div className="fixed inset-0 z-[190] bg-rose-950/92 backdrop-blur-2xl flex items-center justify-center p-6 text-white">
            <div className="w-full max-w-xl rounded-[36px] bg-stone-950/90 border-2 border-rose-500/80 shadow-[0_30px_90px_rgba(244,63,94,0.45)] p-7 sm:p-10 text-center space-y-6">
              <div className="w-20 h-20 rounded-full bg-rose-600 mx-auto flex items-center justify-center animate-bounce shadow-lg shadow-rose-600/40">
                <BellRing className="w-10 h-10 text-white" />
              </div>
              <div className="space-y-2">
                <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-rose-300">
                  ¡Temporizador terminado!
                </p>
                <h2 className="text-3xl sm:text-5xl font-extrabold leading-tight">
                  {finishedTimers[0].label}
                </h2>
                <p className="text-5xl sm:text-6xl font-black num-tabular text-rose-400">
                  00:00
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => dismissFinished(finishedTimers[0].id)}
                  className="min-h-[64px] rounded-2xl bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-xl flex items-center justify-center gap-2 shadow-lg"
                >
                  <BellRing className="w-6 h-6" />
                  Parar alarma
                </button>
                <button
                  type="button"
                  onClick={() => addOneMinute(finishedTimers[0].id)}
                  className="min-h-[64px] rounded-2xl bg-white/15 hover:bg-white/25 text-white font-extrabold text-xl num-tabular flex items-center justify-center gap-2"
                >
                  <Plus className="w-6 h-6" />
                  +1 min más
                </button>
              </div>
              {finishedTimers.length > 1 && (
                <p className="text-xs text-rose-200/80">
                  +{finishedTimers.length - 1} temporizador más terminado
                </p>
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
