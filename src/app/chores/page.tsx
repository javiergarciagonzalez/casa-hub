"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Circle,
  Dog,
  Flame,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import type { ChoreDTO } from "@/lib/repos/chores";

const CATEGORY_GROUPS = [
  { key: "morning", label: "🌅 Mañana" },
  { key: "evening", label: "🌙 Noche" },
  { key: "daily", label: "🔄 Diarias" },
  { key: "weekly", label: "📅 Semanales" },
  { key: "once", label: "📌 Puntuales" },
];

export default function ChoresPage() {
  const { members } = useApp();
  const humanMembers = useMemo(
    () => members.filter((m) => m.is_pet === 0),
    [members]
  );

  const [chores, setChores] = useState<ChoreDTO[]>([]);
  const [selectedActorId, setSelectedActorId] = useState<number | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  // New chore form
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("daily");
  const [assignedMemberId, setAssignedMemberId] = useState<string>("");

  const loadChores = useCallback(async () => {
    const res = await fetch("/api/chores", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setChores(data.chores as ChoreDTO[]);
    }
  }, []);

  useEffect(() => {
    void loadChores();
  }, [loadChores]);

  useEffect(() => {
    if (selectedActorId === null && humanMembers.length > 0) {
      setSelectedActorId(humanMembers[0].id);
    }
  }, [humanMembers, selectedActorId]);

  const handleToggle = async (choreId: number) => {
    const res = await fetch(`/api/chores/${choreId}/toggle`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ memberId: selectedActorId }),
    });
    if (res.ok) {
      void loadChores();
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const res = await fetch("/api/chores", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: title.trim(),
        category,
        assigned_member_id: assignedMemberId ? Number(assignedMemberId) : null,
        frequency_days: category === "weekly" ? 7 : category === "once" ? null : 1,
      }),
    });
    if (res.ok) {
      setTitle("");
      setModalOpen(false);
      void loadChores();
    }
  };

  const handleDelete = async (id: number) => {
    setChores((prev) => prev.filter((c) => c.id !== id));
    await fetch(`/api/chores/${id}`, { method: "DELETE" });
  };

  const petChores = useMemo(
    () => chores.filter((c) => c.category === "pet"),
    [chores]
  );

  return (
    <div className="space-y-6">
      {/* Who is checking + Add Button */}
      <div className="rounded-3xl bg-white border border-stone-200/80 shadow-sm p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-stone-500 mr-1">
            ¿Quién marca?
          </span>
          {humanMembers.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setSelectedActorId(m.id)}
              className={`min-h-[48px] px-4 rounded-2xl border text-sm font-semibold flex items-center gap-2 ${
                selectedActorId === m.id
                  ? "bg-stone-900 text-white border-stone-900 dark:bg-[#B6EADA] dark:text-[#060b19]"
                  : "bg-stone-50 dark:bg-[#0a1326] border-stone-200/80"
              }`}
            >
              <span>{m.avatar_emoji}</span>
              <span>{m.name}</span>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="min-h-[48px] px-5 rounded-2xl btn-primary font-semibold text-sm flex items-center justify-center gap-2 shrink-0"
        >
          <Plus className="w-5 h-5" />
          Nueva rutina
        </button>
      </div>

      {/* Neo Pet Care Highlight */}
      {petChores.length > 0 && (
        <section className="rounded-3xl bg-amber-500/10 border border-amber-500/30 p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <Dog className="w-6 h-6 text-amber-600 dark:text-amber-300" />
            <h2 className="text-xl font-bold">Cuidado de Neo 🐶</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {petChores.map((chore) => (
              <div
                key={chore.id}
                className="rounded-2xl bg-white border border-stone-200/80 p-3.5 flex items-center gap-2 shadow-sm"
              >
                <button
                  type="button"
                  onClick={() => void handleToggle(chore.id)}
                  className="flex-1 min-h-[56px] flex items-center gap-3 text-left"
                >
                  {chore.completed_today ? (
                    <CheckCircle2 className="w-7 h-7 text-emerald-500 shrink-0" />
                  ) : (
                    <Circle className="w-7 h-7 text-stone-400 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <p
                      className={`font-bold text-base truncate ${
                        chore.completed_today ? "line-through text-stone-500" : ""
                      }`}
                    >
                      {chore.title}
                    </p>
                    {chore.completed_today && chore.last_completed_at ? (
                      <p className="text-xs text-emerald-700 dark:text-emerald-300 font-medium num-tabular">
                        Hecho a las {chore.last_completed_at.slice(11, 16)}
                        {chore.last_completed_by_name
                          ? ` por ${chore.last_completed_by_name}`
                          : ""}
                      </p>
                    ) : (
                      <p className="text-xs text-stone-500">Pendiente hoy</p>
                    )}
                  </div>
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Routine Sections */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {CATEGORY_GROUPS.map((group) => {
          const groupChores = chores.filter((c) => c.category === group.key);
          if (groupChores.length === 0) return null;

          return (
            <section
              key={group.key}
              className="rounded-3xl bg-white border border-stone-200/80 shadow-sm p-5 space-y-3"
            >
              <h3 className="text-lg font-bold">{group.label}</h3>
              <div className="space-y-2">
                {groupChores.map((chore) => (
                  <div
                    key={chore.id}
                    className="flex items-center gap-2 rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 pr-2"
                  >
                    <button
                      type="button"
                      onClick={() => void handleToggle(chore.id)}
                      className="flex-1 min-h-[56px] px-3.5 py-2 flex items-center gap-3 text-left"
                    >
                      {chore.completed_today ? (
                        <CheckCircle2 className="w-6 h-6 text-emerald-500 shrink-0" />
                      ) : (
                        <Circle className="w-6 h-6 text-stone-400 shrink-0" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p
                          className={`font-semibold text-base truncate ${
                            chore.completed_today ? "line-through text-stone-500" : ""
                          }`}
                        >
                          {chore.title}
                        </p>
                        {chore.assigned_member_name && (
                          <span className="text-xs text-stone-500">
                            {chore.assigned_member_emoji} {chore.assigned_member_name}
                          </span>
                        )}
                      </div>
                      {chore.streak_count > 0 && (
                        <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 num-tabular shrink-0">
                          <Flame className="w-3.5 h-3.5" />
                          {chore.streak_count}
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleDelete(chore.id)}
                      className="min-h-[48px] min-w-[48px] rounded-xl flex items-center justify-center text-stone-400 hover:text-rose-600"
                      aria-label={`Eliminar ${chore.title}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>

      {/* Create Chore Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setModalOpen(false)}
        >
          <form
            onSubmit={handleCreate}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-white border border-stone-200/80 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-bold">Nueva rutina o tarea</h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="min-h-[48px] min-w-[48px] rounded-xl bg-stone-100 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej: Regar plantas, Sacar basura..."
              className="w-full min-h-[48px] px-4 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80"
            />

            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full min-h-[48px] px-3 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80"
            >
              <option value="pet">🐶 Mascota (Neo)</option>
              <option value="morning">🌅 Mañana</option>
              <option value="evening">🌙 Noche</option>
              <option value="daily">🔄 Diaria</option>
              <option value="weekly">📅 Semanal</option>
              <option value="once">📌 Puntual</option>
            </select>

            <select
              value={assignedMemberId}
              onChange={(e) => setAssignedMemberId(e.target.value)}
              className="w-full min-h-[48px] px-3 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80"
            >
              <option value="">Cualquiera en casa</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.avatar_emoji} {m.name}
                </option>
              ))}
            </select>

            <button
              type="submit"
              className="w-full min-h-[52px] rounded-2xl btn-primary font-semibold"
            >
              Guardar rutina
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
