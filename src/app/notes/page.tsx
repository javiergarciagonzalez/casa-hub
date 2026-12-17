"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Plus,
  Pin,
  Trash2,
  Phone,
  Recycle,
  X,
  Save,
  Pencil,
  RotateCcw,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { WifiQrCard } from "@/components/WifiQrCard";

interface NoteDTO {
  id: number;
  title: string;
  content: string;
  color: string;
  is_pinned: number;
  drawing_data?: string | null;
  updated_at: string;
}

interface HomeContact {
  name: string;
  role: string;
  phone: string;
}

const NOTE_COLORS = [
  {
    key: "amber",
    cls: "bg-amber-500/15 border-amber-500/35",
    dot: "bg-amber-400",
  },
  { key: "sky", cls: "bg-sky-500/15 border-sky-500/35", dot: "bg-sky-400" },
  {
    key: "emerald",
    cls: "bg-emerald-500/15 border-emerald-500/35",
    dot: "bg-emerald-400",
  },
  { key: "rose", cls: "bg-rose-500/15 border-rose-500/35", dot: "bg-rose-400" },
  {
    key: "slate",
    cls: "bg-slate-500/15 border-slate-500/35",
    dot: "bg-slate-400",
  },
];

export default function NotesPage() {
  const { settings, refreshSettings } = useApp();
  const [notes, setNotes] = useState<NoteDTO[]>([]);
  const [modalOpen, setModalOpen] = useState(false);

  // Note form
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [color, setColor] = useState("amber");
  const [isPinned, setIsPinned] = useState(true);
  const [drawMode, setDrawMode] = useState(false);
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const drawingRef = React.useRef(false);
  const hasDrawnRef = React.useRef(false);

  // Home contacts & trash schedule
  const [contacts, setContacts] = useState<HomeContact[]>([]);
  const [newContactName, setNewContactName] = useState("");
  const [newContactPhone, setNewContactPhone] = useState("");
  const [trashText, setTrashText] = useState("");
  const [savingInfo, setSavingInfo] = useState(false);

  const loadNotes = useCallback(async () => {
    const res = await fetch("/api/notes", { cache: "no-store" });
    if (res.ok) {
      setNotes((await res.json()) as NoteDTO[]);
    }
  }, []);

  useEffect(() => {
    void loadNotes();
  }, [loadNotes]);

  useEffect(() => {
    try {
      if (settings.home_contacts_json) {
        setContacts(JSON.parse(settings.home_contacts_json));
      }
    } catch {
      setContacts([]);
    }
    if (settings.trash_schedule_json !== undefined) {
      setTrashText(settings.trash_schedule_json);
    }
  }, [settings.home_contacts_json, settings.trash_schedule_json]);

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
    hasDrawnRef.current = false;
  };

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handleCreateNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() && !hasDrawnRef.current) return;
    const drawingData =
      drawMode && hasDrawnRef.current && canvasRef.current
        ? canvasRef.current.toDataURL("image/png")
        : null;
    const res = await fetch("/api/notes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: title.trim() || "Nota rápida",
        content,
        color,
        is_pinned: isPinned,
        drawing_data: drawingData,
      }),
    });
    if (res.ok) {
      setTitle("");
      setContent("");
      clearCanvas();
      setDrawMode(false);
      setModalOpen(false);
      void loadNotes();
    }
  };

  const handleTogglePin = async (note: NoteDTO) => {
    const nextPinned = note.is_pinned === 1 ? 0 : 1;
    setNotes((prev) =>
      prev.map((n) => (n.id === note.id ? { ...n, is_pinned: nextPinned } : n))
    );
    await fetch(`/api/notes/${note.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_pinned: nextPinned }),
    });
    void loadNotes();
  };

  const handleDeleteNote = async (id: number) => {
    setNotes((prev) => prev.filter((n) => n.id !== id));
    await fetch(`/api/notes/${id}`, { method: "DELETE" });
  };

  const handleAddContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newContactName.trim() || !newContactPhone.trim()) return;
    const next = [
      ...contacts,
      { name: newContactName.trim(), role: "", phone: newContactPhone.trim() },
    ];
    setContacts(next);
    setNewContactName("");
    setNewContactPhone("");
    await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ home_contacts_json: JSON.stringify(next) }),
    });
    void refreshSettings();
  };

  const handleDeleteContact = async (idx: number) => {
    const next = contacts.filter((_, i) => i !== idx);
    setContacts(next);
    await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ home_contacts_json: JSON.stringify(next) }),
    });
    void refreshSettings();
  };

  const handleSaveTrash = async () => {
    setSavingInfo(true);
    try {
      await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trash_schedule_json: trashText }),
      });
      void refreshSettings();
    } finally {
      setSavingInfo(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left: Sticky Notes Board (2/3) */}
      <div className="lg:col-span-8 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold">Tablón Familiar</h2>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="min-h-[48px] px-5 rounded-2xl btn-primary font-semibold text-sm flex items-center gap-2"
          >
            <Plus className="w-5 h-5" />
            Nueva nota
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {notes.map((note) => {
            const style =
              NOTE_COLORS.find((c) => c.key === note.color) ?? NOTE_COLORS[0];
            return (
              <article
                key={note.id}
                className={`rounded-3xl border p-5 flex flex-col justify-between gap-4 ${style.cls}`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-lg font-bold">{note.title}</h3>
                    <div className="flex items-center gap-1 -mt-1 -mr-1">
                      <button
                        type="button"
                        onClick={() => void handleTogglePin(note)}
                        className={`min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center ${
                          note.is_pinned === 1
                            ? "bg-stone-900 text-white dark:bg-[#B6EADA] dark:text-[#060b19]"
                            : "text-stone-500 hover:bg-black/5"
                        }`}
                        aria-label="Fijar nota en inicio"
                        title="Fijar en inicio"
                      >
                        <Pin className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteNote(note.id)}
                        className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-rose-600 hover:bg-black/5"
                        aria-label="Eliminar nota"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  {note.drawing_data && (
                    <img
                      src={note.drawing_data}
                      alt={note.title}
                      className="mt-2 w-full rounded-2xl bg-white/80 dark:bg-white/90 border border-black/10 max-h-44 object-contain"
                    />
                  )}
                  {note.content && (
                    <p className="mt-2 text-sm whitespace-pre-line leading-relaxed">
                      {note.content}
                    </p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {/* Right: Home Info Panel (1/3) */}
      <aside className="lg:col-span-4 space-y-5">
        <WifiQrCard />

        {/* Useful Contacts */}
        <section className="rounded-3xl bg-white border border-stone-200/80 shadow-sm p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <Phone className="w-5 h-5 text-emerald-500" />
            <h3 className="text-lg font-bold">Teléfonos Útiles</h3>
          </div>

          <div className="space-y-2">
            {contacts.map((c, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between gap-2 rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-sm truncate">{c.name}</p>
                  <p className="text-xs font-mono text-stone-500">{c.phone}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDeleteContact(idx)}
                  className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-rose-600"
                  aria-label={`Eliminar ${c.name}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddContact} className="space-y-2">
            <input
              type="text"
              value={newContactName}
              onChange={(e) => setNewContactName(e.target.value)}
              placeholder="Ej: Veterinario Neo"
              className="w-full min-h-[44px] px-3 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 text-sm"
            />
            <div className="flex gap-2">
              <input
                type="text"
                value={newContactPhone}
                onChange={(e) => setNewContactPhone(e.target.value)}
                placeholder="Teléfono"
                className="flex-1 min-h-[44px] px-3 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 text-sm"
              />
              <button
                type="submit"
                className="min-h-[44px] px-4 rounded-xl btn-primary text-sm font-semibold"
              >
                Añadir
              </button>
            </div>
          </form>
        </section>

        {/* Trash / Recycling */}
        <section className="rounded-3xl bg-white border border-stone-200/80 shadow-sm p-5 space-y-3">
          <div className="flex items-center gap-2.5">
            <Recycle className="w-5 h-5 text-amber-500" />
            <h3 className="text-lg font-bold">Basura y Reciclaje</h3>
          </div>
          <textarea
            rows={3}
            value={trashText}
            onChange={(e) => setTrashText(e.target.value)}
            placeholder="Ej: Orgánica todos los días a partir de las 20:00. Punto limpio sábados."
            className="w-full p-3 rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 text-sm"
          />
          <button
            type="button"
            onClick={() => void handleSaveTrash()}
            disabled={savingInfo}
            className="w-full min-h-[48px] rounded-2xl bg-stone-100 hover:bg-stone-200 font-semibold text-sm flex items-center justify-center gap-2"
          >
            <Save className="w-4 h-4" />
            {savingInfo ? "Guardando..." : "Guardar horario"}
          </button>
        </section>
      </aside>

      {/* New Note Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setModalOpen(false)}
        >
          <form
            onSubmit={handleCreateNote}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-white border border-stone-200/80 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-bold">Nueva nota</h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="min-h-[48px] min-w-[48px] rounded-xl bg-stone-100 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setDrawMode(false)}
                className={`flex-1 min-h-[42px] rounded-xl text-xs font-bold border ${
                  !drawMode
                    ? "bg-stone-900 text-white border-stone-900 dark:bg-[#B6EADA] dark:text-[#060b19]"
                    : "bg-stone-50 dark:bg-[#0a1326] border-stone-200/80"
                }`}
              >
                Texto
              </button>
              <button
                type="button"
                onClick={() => setDrawMode(true)}
                className={`flex-1 min-h-[42px] rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 ${
                  drawMode
                    ? "bg-stone-900 text-white border-stone-900 dark:bg-[#B6EADA] dark:text-[#060b19]"
                    : "bg-stone-50 dark:bg-[#0a1326] border-stone-200/80"
                }`}
              >
                <Pencil className="w-3.5 h-3.5" />
                Dibujar con el dedo
              </button>
            </div>

            <input
              type="text"
              required={!drawMode}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Título de la nota (ej: Para Marina ☕)"
              className="w-full min-h-[48px] px-4 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80"
            />

            {drawMode ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-stone-500">
                  <span>Escribe o dibuja con el dedo en el iPad:</span>
                  <button
                    type="button"
                    onClick={clearCanvas}
                    className="inline-flex items-center gap-1 font-semibold hover:text-stone-800"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Limpiar
                  </button>
                </div>
                <canvas
                  ref={canvasRef}
                  width={560}
                  height={240}
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    const ctx = e.currentTarget.getContext("2d");
                    if (!ctx) return;
                    const pt = getCanvasPoint(e);
                    ctx.strokeStyle = "#0f172a";
                    ctx.lineWidth = 4;
                    ctx.lineCap = "round";
                    ctx.lineJoin = "round";
                    ctx.beginPath();
                    ctx.moveTo(pt.x, pt.y);
                    drawingRef.current = true;
                    hasDrawnRef.current = true;
                  }}
                  onPointerMove={(e) => {
                    if (!drawingRef.current) return;
                    const ctx = e.currentTarget.getContext("2d");
                    if (!ctx) return;
                    const pt = getCanvasPoint(e);
                    ctx.lineTo(pt.x, pt.y);
                    ctx.stroke();
                  }}
                  onPointerUp={() => {
                    drawingRef.current = false;
                  }}
                  className="w-full h-44 rounded-2xl bg-amber-50 border border-stone-300 touch-none cursor-crosshair"
                />
              </div>
            ) : (
              <textarea
                rows={4}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Escribe aquí el mensaje o recordatorio..."
                className="w-full p-3 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 text-sm"
              />
            )}

            <div className="flex items-center justify-between">
              <div className="flex gap-2">
                {NOTE_COLORS.map((c) => (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => setColor(c.key)}
                    className={`w-10 h-10 rounded-full ${c.dot} ${
                      color === c.key ? "ring-4 ring-stone-900/25 dark:ring-white/40" : ""
                    }`}
                    aria-label={`Color ${c.key}`}
                  />
                ))}
              </div>

              <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPinned}
                  onChange={(e) => setIsPinned(e.target.checked)}
                  className="w-5 h-5"
                />
                Fijar en inicio
              </label>
            </div>

            <button
              type="submit"
              className="w-full min-h-[52px] rounded-2xl btn-primary font-semibold"
            >
              Guardar nota
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
