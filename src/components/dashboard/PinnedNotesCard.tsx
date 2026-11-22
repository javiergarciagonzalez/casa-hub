"use client";

import React from "react";
import Link from "next/link";
import { StickyNote } from "lucide-react";

export interface PinnedNoteDTO {
  id: number;
  title: string;
  content: string;
  color: string;
}

const NOTE_COLOR_MAP: Record<string, string> = {
  amber: "bg-amber-500/15 border-amber-500/30",
  sky: "bg-sky-500/15 border-sky-500/30",
  emerald: "bg-emerald-500/15 border-emerald-500/30",
  rose: "bg-rose-500/15 border-rose-500/30",
  slate: "bg-slate-500/15 border-slate-500/30",
};

export function PinnedNotesCard({ notes }: { notes: PinnedNoteDTO[] }) {
  return (
    <section className="rounded-3xl bg-white border border-stone-200/80 shadow-sm p-5 lg:p-6 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <StickyNote className="w-5 h-5 text-stone-500" />
          <h2 className="text-lg font-semibold">Notas Fijadas</h2>
        </div>
        <Link
          href="/notes"
          className="text-sm font-medium text-stone-500 hover:text-stone-900 min-h-[48px] flex items-center px-2"
        >
          Tablón →
        </Link>
      </div>

      {notes.length === 0 ? (
        <p className="text-sm text-stone-500 py-2">No hay notas fijadas.</p>
      ) : (
        <div className="space-y-2">
          {notes.slice(0, 3).map((note) => (
            <div
              key={note.id}
              className={`rounded-2xl border p-3.5 ${
                NOTE_COLOR_MAP[note.color] ?? NOTE_COLOR_MAP.amber
              }`}
            >
              <p className="font-semibold text-sm">{note.title}</p>
              {note.content && (
                <p className="mt-1 text-xs text-stone-700 dark:text-slate-300 line-clamp-3 whitespace-pre-line">
                  {note.content}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
