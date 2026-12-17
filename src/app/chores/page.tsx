"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Circle,
  Plus,
  RefreshCw,
  CalendarCheck2,
  Clock,
  Trash2,
  Sparkles,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import type { GoogleTaskDTO } from "@/lib/google-tasks";
import type { ChoreDTO } from "@/lib/repos/chores";

export default function ChoresPage() {
  const { members } = useApp();
  const humanMembers = members.filter((m) => m.is_pet === 0);
  const [selectedMemberId, setSelectedMemberId] = useState<number | null>(null);

  // Local household chores & periodic counters
  const [chores, setChores] = useState<ChoreDTO[]>([]);
  const [newChoreTitle, setNewChoreTitle] = useState("");
  const [newChoreType, setNewChoreType] = useState<"daily" | "periodic">("daily");

  // Google Tasks
  const [connected, setConnected] = useState<boolean | null>(null);
  const [tasks, setTasks] = useState<GoogleTaskDTO[]>([]);
  const [taskLists, setTaskLists] = useState<Array<{ id: string; title: string }>>([]);
  const [newTitle, setNewTitle] = useState("");
  const [selectedListId, setSelectedListId] = useState("@default");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (selectedMemberId === null && humanMembers.length > 0) {
      setSelectedMemberId(humanMembers[0].id);
    }
  }, [humanMembers, selectedMemberId]);

  const loadChores = useCallback(async () => {
    const res = await fetch("/api/chores", { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as { chores: ChoreDTO[] };
      setChores(data.chores || []);
    }
  }, []);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/google/tasks", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as {
          connected: boolean;
          tasks: GoogleTaskDTO[];
          taskLists: Array<{ id: string; title: string }>;
        };
        setConnected(data.connected);
        setTasks(data.tasks || []);
        setTaskLists(data.taskLists || []);
        if (data.taskLists?.length > 0 && selectedListId === "@default") {
          setSelectedListId(data.taskLists[0].id);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [selectedListId]);

  useEffect(() => {
    void loadChores();
    void loadTasks();
  }, [loadChores, loadTasks]);

  const handleToggleChore = async (chore: ChoreDTO) => {
    const res = await fetch(`/api/chores/${chore.id}/toggle`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ memberId: selectedMemberId }),
    });
    if (res.ok) {
      void loadChores();
    }
  };

  const handleCreateChore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newChoreTitle.trim()) return;
    const res = await fetch("/api/chores", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: newChoreTitle.trim(),
        category: newChoreType,
        frequency_days: newChoreType === "periodic" ? 7 : 1,
      }),
    });
    if (res.ok) {
      setNewChoreTitle("");
      void loadChores();
    }
  };

  const handleDeleteChore = async (id: number) => {
    setChores((prev) => prev.filter((c) => c.id !== id));
    await fetch(`/api/chores/${id}`, { method: "DELETE" });
  };

  const handleToggleTask = async (task: GoogleTaskDTO) => {
    const nextCompleted = task.status !== "completed";
    setTasks((prev) =>
      prev.map((t) =>
        t.id === task.id
          ? { ...t, status: nextCompleted ? "completed" : "needsAction" }
          : t
      )
    );
    await fetch(`/api/google/tasks/${encodeURIComponent(task.id)}/toggle`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        taskListId: task.taskListId,
        completed: nextCompleted,
      }),
    });
    void loadTasks();
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const title = newTitle.trim();
    setNewTitle("");
    await fetch("/api/google/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, taskListId: selectedListId }),
    });
    void loadTasks();
  };

  const dailyChores = chores.filter((c) => c.category !== "periodic");
  const periodicChores = chores.filter((c) => c.category === "periodic");
  const pendingTasks = tasks.filter((t) => t.status === "needsAction");
  const completedTasks = tasks.filter((t) => t.status === "completed");

  const formatDaysAgo = (days: number | null) => {
    if (days === null) return "Sin registro";
    if (days === 0) return "Hecho hoy";
    if (days === 1) return "Hace 1 día";
    return `Hace ${days} días`;
  };

  return (
    <div className="space-y-6">
      {/* Who is tapping bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-bold uppercase tracking-wider text-stone-500">
            Marca como:
          </span>
          {humanMembers.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setSelectedMemberId(m.id)}
              className={`min-h-[44px] px-4 rounded-2xl border text-sm font-bold flex items-center gap-2 transition-colors ${
                selectedMemberId === m.id
                  ? "bg-stone-900 text-white border-stone-900 dark:bg-[#B6EADA] dark:text-[#060b19]"
                  : "bg-white border-stone-200/80 text-stone-700"
              }`}
            >
              <span>{m.avatar_emoji}</span>
              <span>{m.name}</span>
            </button>
          ))}
        </div>

        <form onSubmit={handleCreateChore} className="flex flex-wrap gap-2">
          <input
            type="text"
            value={newChoreTitle}
            onChange={(e) => setNewChoreTitle(e.target.value)}
            placeholder="Nueva rutina o contador (ej: Sábanas)..."
            className="min-h-[48px] px-4 rounded-2xl bg-white border border-stone-200/80 text-sm min-w-[220px]"
          />
          <select
            value={newChoreType}
            onChange={(e) => setNewChoreType(e.target.value as "daily" | "periodic")}
            className="min-h-[48px] px-3 rounded-2xl bg-white border border-stone-200/80 text-sm font-semibold"
          >
            <option value="daily">Check diario</option>
            <option value="periodic">Contador &quot;Hace X días&quot;</option>
          </select>
          <button
            type="submit"
            className="min-h-[48px] px-5 rounded-2xl btn-primary font-bold text-sm flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Añadir
          </button>
        </form>
      </div>

      {/* 1. Daily Coordination Checks (e.g. Neo, Dishwasher) */}
      <section className="rounded-[28px] bg-white border border-stone-200/80 shadow-sm p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-emerald-500" />
          <h2 className="text-lg font-bold">Rutinas de hoy (¿Ya lo hizo alguien?)</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {dailyChores.map((c) => {
            const doneTime = c.last_completed_at ? c.last_completed_at.slice(11, 16) : "";
            return (
              <div
                key={c.id}
                className={`rounded-2xl border flex items-center gap-2 pr-2 transition-colors ${
                  c.completed_today
                    ? "bg-emerald-500/10 border-emerald-500/35"
                    : "bg-stone-50 dark:bg-[#0a1326] border-stone-200/80"
                }`}
              >
                <button
                  type="button"
                  onClick={() => void handleToggleChore(c)}
                  className="flex-1 min-h-[68px] p-3.5 flex items-center gap-3 text-left min-w-0"
                >
                  {c.completed_today ? (
                    <CheckCircle2 className="w-6 h-6 text-emerald-500 shrink-0" />
                  ) : (
                    <Circle className="w-6 h-6 text-stone-400 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <p
                      className={`font-bold text-sm sm:text-base truncate ${
                        c.completed_today ? "line-through opacity-75" : ""
                      }`}
                    >
                      {c.title}
                    </p>
                    <p className="text-xs text-stone-500 truncate">
                      {c.completed_today
                        ? `Hecho${c.last_completed_by_name ? ` por ${c.last_completed_by_emoji || ""} ${c.last_completed_by_name}` : ""}${doneTime ? ` a las ${doneTime}` : ""}`
                        : "Pendiente hoy · toca para marcar"}
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => void handleDeleteChore(c.id)}
                  className="min-h-[40px] min-w-[40px] rounded-xl text-stone-400 hover:text-rose-500 flex items-center justify-center shrink-0"
                  aria-label={`Eliminar ${c.title}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* 2. "Hace X días" Periodic Counters */}
      <section className="rounded-[28px] bg-white border border-stone-200/80 shadow-sm p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Clock className="w-5 h-5 text-amber-500" />
          <h2 className="text-lg font-bold">Contadores &quot;Hace X días&quot;</h2>
        </div>

        {periodicChores.length === 0 ? (
          <p className="text-sm text-stone-500">
            Añade arriba un contador como &quot;Cambiar sábanas&quot;, &quot;Limpiar Airfryer&quot; o &quot;Regar plantas&quot;.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {periodicChores.map((c) => (
              <div
                key={c.id}
                className="rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 flex items-center gap-2 pr-2"
              >
                <button
                  type="button"
                  onClick={() => void handleToggleChore(c)}
                  className="flex-1 min-h-[68px] p-3.5 flex items-center justify-between gap-3 text-left min-w-0"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-sm sm:text-base truncate">{c.title}</p>
                    <p className="text-xs text-stone-500 truncate">
                      {c.last_completed_by_name
                        ? `Última vez: ${c.last_completed_by_emoji || ""} ${c.last_completed_by_name}`
                        : "Toca cuando lo hagas"}
                    </p>
                  </div>
                  <span
                    className={`px-3 py-1.5 rounded-xl text-xs font-extrabold shrink-0 num-tabular ${
                      c.days_since_last === 0
                        ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : c.days_since_last !== null && c.days_since_last >= 7
                          ? "bg-amber-500/20 text-amber-800 dark:text-amber-200"
                          : "bg-stone-200/70 dark:bg-[#162647] text-stone-700 dark:text-slate-200"
                    }`}
                  >
                    {formatDaysAgo(c.days_since_last)}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleDeleteChore(c.id)}
                  className="min-h-[40px] min-w-[40px] rounded-xl text-stone-400 hover:text-rose-500 flex items-center justify-center shrink-0"
                  aria-label={`Eliminar ${c.title}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 3. Google Tasks */}
      {connected === false ? (
        <div className="rounded-[28px] bg-white border border-stone-200/80 shadow-sm p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <CalendarCheck2 className="w-8 h-8 text-sky-500 shrink-0" />
            <div>
              <h3 className="font-bold text-base">Google Tasks no conectado</h3>
              <p className="text-xs text-stone-500">
                Conecta tu cuenta en Ajustes para sincronizar también tus recordatorios de Google.
              </p>
            </div>
          </div>
          <Link
            href="/settings"
            className="min-h-[44px] px-4 rounded-xl bg-stone-100 hover:bg-stone-200 font-bold text-sm flex items-center"
          >
            Ir a Ajustes →
          </Link>
        </div>
      ) : (
        <section className="rounded-[28px] bg-white border border-stone-200/80 shadow-sm p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold">Google Tasks ({pendingTasks.length})</h2>
            <button
              type="button"
              onClick={() => void loadTasks()}
              className="min-h-[44px] px-4 rounded-xl bg-stone-100 hover:bg-stone-200 font-semibold text-sm flex items-center gap-2"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
              Sincronizar
            </button>
          </div>

          <form onSubmit={handleCreateTask} className="flex flex-wrap gap-2">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Añadir tarea a Google Tasks..."
              className="flex-1 min-w-[200px] min-h-[48px] px-4 rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 text-sm"
            />
            {taskLists.length > 1 && (
              <select
                value={selectedListId}
                onChange={(e) => setSelectedListId(e.target.value)}
                className="min-h-[48px] px-3 rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 text-sm font-semibold"
              >
                {taskLists.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.title}
                  </option>
                ))}
              </select>
            )}
            <button
              type="submit"
              className="min-h-[48px] px-5 rounded-2xl btn-primary font-bold text-sm flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              Añadir
            </button>
          </form>

          {pendingTasks.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {pendingTasks.map((task) => (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => void handleToggleTask(task)}
                  className="min-h-[60px] p-3.5 rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 flex items-center gap-3 text-left hover:bg-emerald-500/10"
                >
                  <Circle className="w-5 h-5 text-stone-400 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-sm truncate">{task.title}</p>
                    <p className="text-xs text-stone-500">{task.taskListTitle}</p>
                  </div>
                </button>
              ))}
            </div>
          )}

          {completedTasks.length > 0 && (
            <div className="pt-2 border-t border-stone-200/60 grid grid-cols-1 md:grid-cols-2 gap-2 opacity-75">
              {completedTasks.slice(0, 6).map((task) => (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => void handleToggleTask(task)}
                  className="min-h-[48px] p-3 rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 flex items-center gap-3 text-left"
                >
                  <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
                  <span className="font-semibold text-xs line-through truncate">
                    {task.title}
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
