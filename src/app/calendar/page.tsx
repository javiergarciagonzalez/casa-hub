"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  X,
  Trash2,
  Pencil,
  MapPin,
  Calendar as CalendarIcon,
  RefreshCw,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import type { UnifiedCalendarEvent } from "@/lib/repos/calendar";
import { getTodayIsoDate } from "@/lib/formatters";
import {
  eventOccursOnDate,
  formatEventDayTimeLabel,
  formatEventRangeSummary,
} from "@/lib/calendar-utils";

type CalendarView = "week" | "day" | "month";

function toIso(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function getMonday(d: Date): Date {
  const c = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const day = c.getDay();
  c.setDate(c.getDate() + (day === 0 ? -6 : 1 - day));
  return c;
}

export default function CalendarPage() {
  const { members } = useApp();
  const [view, setView] = useState<CalendarView>("week");
  const [anchorDate, setAnchorDate] = useState<Date>(() => new Date());
  const [selectedMemberId, setSelectedMemberId] = useState<number | null>(null);
  const [events, setEvents] = useState<UnifiedCalendarEvent[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  // Create / Edit / View Event Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingTarget, setEditingTarget] = useState<
    | { kind: "local"; id: number }
    | { kind: "google"; googleEventId: string; googleCalendarId?: string }
    | null
  >(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [viewingEvent, setViewingEvent] = useState<UnifiedCalendarEvent | null>(null);
  const [title, setTitle] = useState("");
  const [dateStr, setDateStr] = useState(() => getTodayIsoDate());
  const [endDateStr, setEndDateStr] = useState(() => getTodayIsoDate());
  const [timeStr, setTimeStr] = useState("10:00");
  const [endTimeStr, setEndTimeStr] = useState("11:00");
  const [allDay, setAllDay] = useState(false);
  const [memberId, setMemberId] = useState<string>("");
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");

  const todayIso = useMemo(() => getTodayIsoDate(), []);

  const range = useMemo(() => {
    if (view === "day") {
      const iso = toIso(anchorDate);
      return { start: iso, end: iso, days: [new Date(anchorDate)] };
    }
    if (view === "week") {
      const mon = getMonday(anchorDate);
      const days = Array.from({ length: 7 }, (_, i) => {
        const d = new Date(mon);
        d.setDate(d.getDate() + i);
        return d;
      });
      return { start: toIso(days[0]), end: toIso(days[6]), days };
    }
    // Month
    const firstOfMonth = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), 1);
    const gridStart = getMonday(firstOfMonth);
    const days = Array.from({ length: 35 }, (_, i) => {
      const d = new Date(gridStart);
      d.setDate(d.getDate() + i);
      return d;
    });
    return { start: toIso(days[0]), end: toIso(days[days.length - 1]), days };
  }, [view, anchorDate]);

  const loadEvents = useCallback(async (force = false) => {
    if (force) setRefreshing(true);
    try {
      const params = new URLSearchParams({
        start: range.start,
        end: range.end,
      });
      if (selectedMemberId) params.set("memberId", String(selectedMemberId));
      if (force) params.set("refresh", "1");
      const res = await fetch(`/api/calendar/events?${params.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        setEvents((await res.json()) as UnifiedCalendarEvent[]);
      }
    } finally {
      if (force) setRefreshing(false);
    }
  }, [range.start, range.end, selectedMemberId]);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  const navigate = (dir: -1 | 1) => {
    setAnchorDate((prev) => {
      const next = new Date(prev);
      if (view === "day") next.setDate(next.getDate() + dir);
      else if (view === "week") next.setDate(next.getDate() + dir * 7);
      else next.setMonth(next.getMonth() + dir);
      return next;
    });
  };

  const defaultEndTimeFromStart = (hhmm: string): string => {
    const [hStr, mStr] = hhmm.split(":");
    const h = Number(hStr);
    const m = Number(mStr);
    if (!Number.isFinite(h) || !Number.isFinite(m)) return "11:00";
    if (h >= 23) return "23:59";
    return `${String(h + 1).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  };

  const openCreateModal = (presetIso?: string) => {
    const iso = presetIso || toIso(anchorDate);
    setEditingTarget(null);
    setTitle("");
    setDateStr(iso);
    setEndDateStr(iso);
    setTimeStr("10:00");
    setEndTimeStr("11:00");
    setAllDay(false);
    setMemberId("");
    setLocation("");
    setNotes("");
    setFormOpen(true);
  };

  const openEditModal = (ev: UnifiedCalendarEvent) => {
    if (ev.source === "local" && ev.numeric_id) {
      setEditingTarget({ kind: "local", id: ev.numeric_id });
    } else if (ev.source === "google" && ev.google_event_id) {
      setEditingTarget({
        kind: "google",
        googleEventId: ev.google_event_id,
        googleCalendarId: ev.google_calendar_id,
      });
    } else {
      return;
    }

    const startDay = ev.start_at.slice(0, 10);
    const endDay = ev.end_at ? ev.end_at.slice(0, 10) : startDay;
    const startTime =
      !ev.all_day && ev.start_at.length >= 16 ? ev.start_at.slice(11, 16) : "10:00";
    const endTime =
      !ev.all_day && ev.end_at && ev.end_at.length >= 16
        ? ev.end_at.slice(11, 16)
        : defaultEndTimeFromStart(startTime);

    setTitle(ev.title);
    setDateStr(startDay);
    setEndDateStr(endDay >= startDay ? endDay : startDay);
    setTimeStr(startTime);
    setEndTimeStr(endTime);
    setAllDay(ev.all_day);
    setMemberId(ev.member_id ? String(ev.member_id) : "");
    setLocation(ev.location ?? "");
    setNotes(ev.notes ?? "");
    setConfirmDelete(false);
    setViewingEvent(null);
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || saving) return;
    const effectiveEndDate = endDateStr >= dateStr ? endDateStr : dateStr;
    const start_at = allDay ? dateStr : `${dateStr}T${timeStr}:00`;
    const end_at = allDay
      ? effectiveEndDate > dateStr
        ? effectiveEndDate
        : null
      : `${effectiveEndDate}T${endTimeStr}:00`;

    setSaving(true);
    try {
      const isEdit = editingTarget !== null;
      const endpoint =
        editingTarget?.kind === "google"
          ? `/api/calendar/google-events/${encodeURIComponent(
              editingTarget.googleEventId
            )}`
          : editingTarget?.kind === "local"
          ? `/api/calendar/events/${editingTarget.id}`
          : "/api/calendar/events";
      const res = await fetch(endpoint, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          start_at,
          end_at,
          all_day: allDay,
          ...(editingTarget?.kind === "google"
            ? { calendar_id: editingTarget.googleCalendarId || "primary" }
            : { member_id: memberId ? Number(memberId) : null }),
          location: location.trim() || null,
          notes: notes.trim() || null,
        }),
      });
      if (res.ok) {
        const saved = (await res.json()) as {
          google_sync?: { ok?: boolean; skipped?: boolean; error?: string };
        };
        if (saved.google_sync?.ok) {
          setSyncNotice(
            isEdit
              ? "Evento actualizado y sincronizado con Google Calendar."
              : "Evento guardado y sincronizado con Google Calendar."
          );
        } else if (saved.google_sync?.error) {
          setSyncNotice(
            `Guardado en CasaHub, pero no en Google Calendar (${saved.google_sync.error}). Reconecta Google en Ajustes si acabas de cambiar los permisos.`
          );
        } else {
          setSyncNotice(isEdit ? "Evento actualizado." : null);
        }
        setEditingTarget(null);
        setTitle("");
        setLocation("");
        setNotes("");
        setFormOpen(false);
        void loadEvents();
      } else {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        setSyncNotice(err.error || "No se pudo guardar el evento.");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteEvent = async (ev: UnifiedCalendarEvent) => {
    if (deleting) return;
    setDeleting(true);
    try {
      if (ev.source === "local" && ev.numeric_id) {
        const res = await fetch(`/api/calendar/events/${ev.numeric_id}`, {
          method: "DELETE",
        });
        if (res.ok) {
          const data = (await res.json()) as { google_deleted?: boolean | null };
          if (data.google_deleted === true) {
            setSyncNotice("Evento eliminado de CasaHub y de Google Calendar.");
          } else if (data.google_deleted === false) {
            setSyncNotice(
              "Evento eliminado de CasaHub, pero no se pudo borrar en Google Calendar."
            );
          } else {
            setSyncNotice("Evento eliminado de CasaHub.");
          }
          setConfirmDelete(false);
          setViewingEvent(null);
          void loadEvents();
        }
      } else if (ev.source === "google" && ev.google_event_id) {
        const calParam = encodeURIComponent(ev.google_calendar_id || "primary");
        const res = await fetch(
          `/api/calendar/google-events/${encodeURIComponent(
            ev.google_event_id
          )}?calendarId=${calParam}`,
          { method: "DELETE" }
        );
        if (res.ok) {
          setSyncNotice("Evento eliminado de Google Calendar.");
          setConfirmDelete(false);
          setViewingEvent(null);
          void loadEvents();
        } else {
          const err = (await res.json().catch(() => ({}))) as { error?: string };
          setSyncNotice(
            err.error || "No se pudo eliminar el evento en Google Calendar."
          );
        }
      } else if (ev.source === "ical" && ev.feed_id && ev.external_uid) {
        const res = await fetch("/api/calendar/ical-events/delete", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            feed_id: ev.feed_id,
            uid: ev.external_uid,
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as { google_deleted?: boolean | null };
          if (data.google_deleted === true) {
            setSyncNotice("Evento eliminado de CasaHub y de Google Calendar.");
          } else {
            setSyncNotice("Evento eliminado de la vista de CasaHub.");
          }
          setConfirmDelete(false);
          setViewingEvent(null);
          void loadEvents();
        }
      }
    } finally {
      setDeleting(false);
    }
  };

  const headerLabel = useMemo(() => {
    if (view === "day") {
      return anchorDate.toLocaleDateString("es-ES", {
        weekday: "long",
        day: "numeric",
        month: "long",
      });
    }
    return anchorDate.toLocaleDateString("es-ES", {
      month: "long",
      year: "numeric",
    });
  }, [anchorDate, view]);

  return (
    <div className="space-y-5">
      {/* Top Bar */}
      <div className="rounded-3xl bg-white border border-stone-200/80 shadow-sm p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="min-h-[48px] min-w-[48px] rounded-2xl bg-stone-100 flex items-center justify-center"
            aria-label="Anterior"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => setAnchorDate(new Date())}
            className="min-h-[48px] px-4 rounded-2xl bg-stone-100 font-semibold text-sm"
          >
            Hoy
          </button>
          <button
            type="button"
            onClick={() => navigate(1)}
            className="min-h-[48px] min-w-[48px] rounded-2xl bg-stone-100 flex items-center justify-center"
            aria-label="Siguiente"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
          <h2 className="ml-2 text-lg font-bold capitalize">{headerLabel}</h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-2xl bg-stone-100 p-1">
            {(
              [
                { k: "day", l: "Día" },
                { k: "week", l: "Semana" },
                { k: "month", l: "Mes" },
              ] as const
            ).map((v) => (
              <button
                key={v.k}
                type="button"
                onClick={() => setView(v.k)}
                className={`min-h-[40px] px-3.5 rounded-xl text-sm font-semibold transition-colors ${
                  view === v.k
                    ? "bg-white dark:bg-[#162647] shadow-sm"
                    : "text-stone-500"
                }`}
              >
                {v.l}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void loadEvents(true)}
            disabled={refreshing}
            className="min-h-[48px] px-3.5 rounded-2xl bg-stone-100 hover:bg-stone-200 font-semibold text-sm flex items-center gap-2"
            title="Forzar refresco de Google Calendar"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">Actualizar</span>
          </button>

          <button
            type="button"
            onClick={() => openCreateModal()}
            className="min-h-[48px] px-4 rounded-2xl btn-primary font-semibold text-sm flex items-center gap-2"
          >
            <Plus className="w-5 h-5" />
            Nuevo evento
          </button>
        </div>
      </div>

      {/* Member Filter Chips */}
      {syncNotice && (
        <div className="rounded-2xl bg-sky-500/10 border border-sky-500/30 px-4 py-3 text-sm flex items-center justify-between gap-3">
          <span>{syncNotice}</span>
          <button
            type="button"
            onClick={() => setSyncNotice(null)}
            className="min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center text-stone-500"
            aria-label="Cerrar aviso"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSelectedMemberId(null)}
          className={`min-h-[48px] px-4 rounded-2xl border text-sm font-semibold ${
            selectedMemberId === null
              ? "bg-stone-900 text-white border-stone-900 dark:bg-[#B6EADA] dark:text-[#060b19]"
              : "bg-white border-stone-200/80 text-stone-700"
          }`}
        >
          Todos
        </button>
        {members.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setSelectedMemberId(m.id)}
            className={`min-h-[48px] px-4 rounded-2xl border text-sm font-semibold flex items-center gap-2 ${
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

      {/* Views */}
      {view === "day" && (
        <section className="rounded-3xl bg-white border border-stone-200/80 shadow-sm p-5 space-y-3">
          {events.length === 0 ? (
            <div className="py-10 text-center text-stone-500 space-y-2">
              <CalendarIcon className="w-10 h-10 mx-auto text-stone-400" />
              <p>No hay eventos para este día.</p>
            </div>
          ) : (
            events.map((ev) => (
              <button
                key={ev.id}
                type="button"
                onClick={() => setViewingEvent(ev)}
                className="w-full min-h-[64px] p-4 rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 flex items-center gap-4 text-left"
              >
                <span
                  className="w-2 self-stretch rounded-full shrink-0"
                  style={{ backgroundColor: ev.color }}
                />
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-base truncate">{ev.title}</p>
                  <p className="text-xs text-stone-500 num-tabular">
                    {formatEventDayTimeLabel(ev, range.start)}
                    {ev.member_name ? ` · ${ev.member_name}` : ""}
                    {ev.location ? ` · ${ev.location}` : ""}
                  </p>
                </div>
              </button>
            ))
          )}
        </section>
      )}

      {view === "week" && (
        <div className="grid grid-cols-1 lg:grid-cols-7 gap-3">
          {range.days.map((d) => {
            const iso = toIso(d);
            const isToday = iso === todayIso;
            const dayEvents = events.filter((e) => eventOccursOnDate(e, iso));

            return (
              <section
                key={iso}
                className={`rounded-3xl bg-white border p-3.5 min-h-[220px] flex flex-col gap-2.5 ${
                  isToday
                    ? "border-stone-900 dark:border-[#B6EADA]"
                    : "border-stone-200/80"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase text-stone-500">
                    {d.toLocaleDateString("es-ES", { weekday: "short" })}
                  </span>
                  <span
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold num-tabular ${
                      isToday
                        ? "bg-stone-900 text-white dark:bg-[#B6EADA] dark:text-[#060b19]"
                        : "bg-stone-100"
                    }`}
                  >
                    {d.getDate()}
                  </span>
                </div>

                <div className="space-y-1.5 flex-1">
                  {dayEvents.map((ev) => (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => setViewingEvent(ev)}
                      className="w-full min-h-[48px] p-2.5 rounded-xl bg-stone-50 dark:bg-[#0a1326] border-l-4 text-left"
                      style={{ borderLeftColor: ev.color }}
                    >
                      <p className="text-xs font-bold line-clamp-2">{ev.title}</p>
                      <p className="text-[11px] text-stone-500 num-tabular mt-0.5">
                        {formatEventDayTimeLabel(ev, iso)}
                      </p>
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => openCreateModal(iso)}
                    className="w-full min-h-[38px] rounded-xl border border-dashed border-stone-200/80 text-stone-400 hover:text-stone-600 hover:border-stone-300 text-xs font-semibold flex items-center justify-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Añadir
                  </button>
                </div>
              </section>
            );
          })}
        </div>
      )}

      {view === "month" && (
        <div className="rounded-3xl bg-white border border-stone-200/80 p-4 overflow-x-auto">
          <div className="grid grid-cols-7 gap-2 min-w-[640px]">
            {["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map((lbl) => (
              <div
                key={lbl}
                className="text-center text-xs font-bold uppercase text-stone-500 pb-2"
              >
                {lbl}
              </div>
            ))}
            {range.days.map((d) => {
              const iso = toIso(d);
              const isToday = iso === todayIso;
              const inMonth = d.getMonth() === anchorDate.getMonth();
              const dayEvents = events.filter((e) => eventOccursOnDate(e, iso));

              return (
                <div
                  key={iso}
                  className={`min-h-[96px] rounded-2xl border p-2 flex flex-col gap-1 ${
                    isToday
                      ? "border-stone-900 dark:border-[#B6EADA] bg-stone-50 dark:bg-[#0a1326]"
                      : "border-stone-200/80"
                  } ${!inMonth ? "opacity-45" : ""}`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold num-tabular">{d.getDate()}</span>
                    <button
                      type="button"
                      onClick={() => openCreateModal(iso)}
                      className="w-6 h-6 rounded-lg hover:bg-stone-200/70 text-stone-400 flex items-center justify-center"
                      aria-label={`Añadir evento el ${iso}`}
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {dayEvents.slice(0, 3).map((ev) => (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => setViewingEvent(ev)}
                      className="w-full text-left text-[11px] font-semibold px-1.5 py-0.5 rounded truncate text-white"
                      style={{ backgroundColor: ev.color }}
                    >
                      {ev.title}
                    </button>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Create / Edit Event Modal */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => {
            setFormOpen(false);
            setEditingTarget(null);
          }}
        >
          <form
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-white border border-stone-200/80 p-6 space-y-4 shadow-2xl max-h-[90dvh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-bold">
                {editingTarget !== null ? "Editar evento" : "Nuevo evento"}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setFormOpen(false);
                  setEditingTarget(null);
                }}
                className="min-h-[48px] min-w-[48px] rounded-xl bg-stone-100 flex items-center justify-center"
                aria-label="Cerrar formulario"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Título del evento"
              className="w-full min-h-[48px] px-4 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80"
            />

            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-500 mb-1">
                    Inicio
                  </label>
                  <input
                    type="date"
                    required
                    value={dateStr}
                    onChange={(e) => {
                      const next = e.target.value;
                      setDateStr(next);
                      if (endDateStr < next) setEndDateStr(next);
                    }}
                    className="w-full min-h-[48px] px-3 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80"
                  />
                </div>
                {!allDay && (
                  <div>
                    <label className="block text-xs font-semibold text-stone-500 mb-1">
                      Hora inicio
                    </label>
                    <input
                      type="time"
                      value={timeStr}
                      onChange={(e) => setTimeStr(e.target.value)}
                      className="w-full min-h-[48px] px-3 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-500 mb-1">
                    Fin
                  </label>
                  <input
                    type="date"
                    required
                    min={dateStr}
                    value={endDateStr}
                    onChange={(e) => setEndDateStr(e.target.value)}
                    className="w-full min-h-[48px] px-3 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80"
                  />
                </div>
                {!allDay && (
                  <div>
                    <label className="block text-xs font-semibold text-stone-500 mb-1">
                      Hora fin
                    </label>
                    <input
                      type="time"
                      value={endTimeStr}
                      onChange={(e) => setEndTimeStr(e.target.value)}
                      className="w-full min-h-[48px] px-3 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80"
                    />
                  </div>
                )}
              </div>
            </div>

            <label className="flex items-center gap-3 min-h-[48px] px-3 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 cursor-pointer">
              <input
                type="checkbox"
                checked={allDay}
                onChange={(e) => setAllDay(e.target.checked)}
                className="w-5 h-5"
              />
              <span className="text-sm font-medium">Todo el día</span>
            </label>

            {editingTarget?.kind !== "google" && (
              <select
                value={memberId}
                onChange={(e) => setMemberId(e.target.value)}
                className="w-full min-h-[48px] px-3 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80"
              >
                <option value="">Toda la casa</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.avatar_emoji} {m.name}
                  </option>
                ))}
              </select>
            )}

            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Ubicación (opcional)"
              className="w-full min-h-[48px] px-4 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80"
            />

            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Notas (opcional)"
              className="w-full p-3 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 text-sm"
            />

            <button
              type="submit"
              disabled={saving}
              className="w-full min-h-[52px] rounded-2xl btn-primary font-semibold disabled:opacity-60"
            >
              {saving
                ? "Guardando..."
                : editingTarget !== null
                ? "Guardar cambios"
                : "Guardar evento"}
            </button>
          </form>
        </div>
      )}

      {/* Event Detail Modal */}
      {viewingEvent && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => {
            setConfirmDelete(false);
            setViewingEvent(null);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-white border border-stone-200/80 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <span
                  className="inline-block text-xs font-bold px-2.5 py-0.5 rounded-full text-white mb-2"
                  style={{ backgroundColor: viewingEvent.color }}
                >
                  {viewingEvent.source_name}
                </span>
                <h3 className="text-xl font-bold">{viewingEvent.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setConfirmDelete(false);
                  setViewingEvent(null);
                }}
                className="min-h-[48px] min-w-[48px] rounded-xl bg-stone-100 flex items-center justify-center"
                aria-label="Cerrar detalle"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm text-stone-500 num-tabular">
              {formatEventRangeSummary(viewingEvent)}
            </p>

            {viewingEvent.location && (
              <p className="text-sm flex items-center gap-2">
                <MapPin className="w-4 h-4 text-stone-500" />
                {viewingEvent.location}
              </p>
            )}

            {viewingEvent.notes && (
              <p className="text-sm text-stone-600 dark:text-slate-300 whitespace-pre-line">
                {viewingEvent.notes}
              </p>
            )}

            {(viewingEvent.source === "local" && viewingEvent.numeric_id) ||
            (viewingEvent.source === "google" && viewingEvent.google_event_id) ||
            (viewingEvent.source === "ical" &&
              viewingEvent.feed_id &&
              viewingEvent.external_uid) ? (
              <div className="pt-1 space-y-2">
                {viewingEvent.source === "ical" && (
                  <p className="text-xs text-stone-500 bg-stone-100 dark:bg-[#0a1326] rounded-xl px-3 py-2">
                    Evento importado de calendario externo ({viewingEvent.source_name}). Al eliminarlo se ocultará en CasaHub.
                  </p>
                )}

                {confirmDelete ? (
                  <div className="rounded-2xl bg-rose-500/10 border border-rose-500/30 p-3 space-y-2.5">
                    <p className="text-sm font-semibold text-rose-600 dark:text-rose-400">
                      ¿Seguro que quieres eliminar este evento?
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        disabled={deleting}
                        className="min-h-[48px] rounded-xl bg-stone-100 dark:bg-[#0a1326] font-semibold text-sm"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteEvent(viewingEvent)}
                        disabled={deleting}
                        className="min-h-[48px] rounded-xl bg-rose-600 text-white font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-60"
                      >
                        <Trash2 className="w-4 h-4" />
                        {deleting ? "Eliminando..." : "Sí, eliminar"}
                      </button>
                    </div>
                  </div>
                ) : viewingEvent.source === "local" ||
                  viewingEvent.source === "google" ? (
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => openEditModal(viewingEvent)}
                      className="min-h-[48px] rounded-2xl bg-stone-100 hover:bg-stone-200 dark:bg-[#162647] font-semibold text-sm flex items-center justify-center gap-2"
                    >
                      <Pencil className="w-4 h-4" />
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      className="min-h-[48px] rounded-2xl bg-rose-500/15 text-rose-600 dark:text-rose-400 font-semibold text-sm flex items-center justify-center gap-2"
                    >
                      <Trash2 className="w-4 h-4" />
                      Eliminar
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="w-full min-h-[48px] rounded-2xl bg-rose-500/15 text-rose-600 dark:text-rose-400 font-semibold text-sm flex items-center justify-center gap-2"
                  >
                    <Trash2 className="w-4 h-4" />
                    Eliminar evento
                  </button>
                )}
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
