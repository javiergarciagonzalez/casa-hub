"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Circle, Plus, RefreshCw, CalendarCheck2 } from "lucide-react";
import type { GoogleTaskDTO } from "@/lib/google-tasks";

export default function ChoresGoogleTasksPage() {
  const [connected, setConnected] = useState<boolean | null>(null);
  const [tasks, setTasks] = useState<GoogleTaskDTO[]>([]);
  const [taskLists, setTaskLists] = useState<Array<{ id: string; title: string }>>([]);
  const [newTitle, setNewTitle] = useState("");
  const [selectedListId, setSelectedListId] = useState("@default");
  const [loading, setLoading] = useState(true);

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
    void loadTasks();
  }, [loadTasks]);

  const handleToggle = async (task: GoogleTaskDTO) => {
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

  const handleCreate = async (e: React.FormEvent) => {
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

  if (loading && connected === null) {
    return (
      <div className="rounded-3xl bg-white border border-stone-200/80 p-10 text-center text-stone-500">
        Conectando con Google Tasks...
      </div>
    );
  }

  if (connected === false) {
    return (
      <div className="max-w-xl mx-auto rounded-[30px] bg-white border border-stone-200/80 shadow-sm p-8 text-center space-y-4">
        <CalendarCheck2 className="w-12 h-12 mx-auto text-sky-500" />
        <h2 className="text-2xl font-bold">Conecta Google Calendar & Tasks</h2>
        <p className="text-sm text-stone-500">
          Las tareas se sincronizan directamente con tus <strong>Google Tasks</strong>{" "}
          (visibles también en Google Calendar). Cuando completes una aquí en el iPad,
          se marcará como completada automáticamente en Google.
        </p>
        <Link
          href="/settings"
          className="inline-flex min-h-[52px] px-6 rounded-2xl btn-primary font-bold items-center justify-center"
        >
          Conectar cuenta de Google en Ajustes →
        </Link>
      </div>
    );
  }

  const pending = tasks.filter((t) => t.status === "needsAction");
  const completed = tasks.filter((t) => t.status === "completed");

  return (
    <div className="space-y-5">
      <div className="rounded-[28px] bg-white border border-stone-200/80 shadow-sm p-4 flex flex-col sm:flex-row gap-3">
        <form onSubmit={handleCreate} className="flex-1 flex flex-wrap gap-2">
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Añadir nueva tarea a Google Tasks..."
            className="flex-1 min-w-[200px] min-h-[52px] px-4 rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 text-base"
          />
          {taskLists.length > 1 && (
            <select
              value={selectedListId}
              onChange={(e) => setSelectedListId(e.target.value)}
              className="min-h-[52px] px-3 rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 text-sm font-semibold"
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
            className="min-h-[52px] px-6 rounded-2xl btn-primary font-bold flex items-center gap-2"
          >
            <Plus className="w-5 h-5" />
            <span>Añadir</span>
          </button>
        </form>

        <button
          type="button"
          onClick={() => void loadTasks()}
          className="min-h-[52px] px-4 rounded-2xl bg-stone-100 hover:bg-stone-200 font-semibold text-sm flex items-center justify-center gap-2"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          <span>Sincronizar</span>
        </button>
      </div>

      <section className="rounded-[28px] bg-white border border-stone-200/80 shadow-sm p-5 space-y-3">
        <h2 className="text-lg font-bold">Pendientes ({pending.length})</h2>
        {pending.length === 0 ? (
          <p className="text-sm text-stone-500 py-4">
            No tienes tareas pendientes en Google Tasks.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {pending.map((task) => (
              <button
                key={task.id}
                type="button"
                onClick={() => void handleToggle(task)}
                className="min-h-[68px] p-4 rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 flex items-center gap-3 text-left hover:bg-emerald-500/10 transition-colors"
              >
                <Circle className="w-6 h-6 text-stone-400 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-base">{task.title}</p>
                  <p className="text-xs text-stone-500">
                    {task.taskListTitle}
                    {task.due ? ` · Fecha límite: ${task.due}` : ""}
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {completed.length > 0 && (
        <section className="rounded-[28px] bg-white border border-stone-200/80 shadow-sm p-5 space-y-3 opacity-80">
          <h2 className="text-base font-bold text-stone-500">
            Completadas ({completed.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {completed.map((task) => (
              <button
                key={task.id}
                type="button"
                onClick={() => void handleToggle(task)}
                className="min-h-[56px] p-3.5 rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 flex items-center gap-3 text-left"
              >
                <CheckCircle2 className="w-6 h-6 text-emerald-500 shrink-0" />
                <span className="font-semibold text-sm line-through">{task.title}</span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
