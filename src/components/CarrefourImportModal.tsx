"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ShoppingBag, Sparkles, X } from "lucide-react";

interface Props {
  onAddedToShopping?: () => void;
  onImportedFavorites?: () => void;
}

export function CarrefourImportButton({ onImportedFavorites }: Props) {
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [rawText, setRawText] = useState("");
  const [importing, setImporting] = useState(false);
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rawText.trim()) return;
    setImporting(true);
    setFeedback("");
    try {
      const res = await fetch("/api/favorites/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: rawText, source: "carrefour" }),
      });
      const data = await res.json();
      if (res.ok) {
        setFeedback(
          `Importados ${data.importedCount} productos. Ya aparecen organizados por categorías debajo del buscador.`
        );
        setRawText("");
        onImportedFavorites?.();
      } else {
        setFeedback(data.error || "No se pudo importar");
      }
    } finally {
      setImporting(false);
    }
  };

  const modal =
    mounted && open
      ? createPortal(
          <div
            className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xl flex items-end sm:items-center justify-center p-3 sm:p-5"
            onClick={() => setOpen(false)}
          >
            <div
              className="w-full max-w-xl max-h-[88dvh] overflow-y-auto rounded-[32px] bg-white/95 dark:bg-[#0b162c]/95 backdrop-blur-3xl border border-white/80 dark:border-white/15 shadow-2xl p-5 sm:p-6 space-y-5 text-stone-900 dark:text-[#f4fbf9]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="h-10 w-10 rounded-2xl bg-sky-500/15 text-sky-600 dark:text-sky-300 flex items-center justify-center">
                    <ShoppingBag className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold">Importar pedido Carrefour</h2>
                    <p className="text-xs text-stone-500 dark:text-slate-400">
                      Se organizarán por categorías en tu Lista de la Compra
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="min-h-[44px] min-w-[44px] rounded-full bg-stone-100 dark:bg-white/10 flex items-center justify-center"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleImport} className="space-y-3">
                <label className="block text-sm font-medium">
                  Pega el texto de un email/pedido de Carrefour Online (o una lista de productos):
                </label>
                <textarea
                  rows={6}
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  placeholder={
                    "Pechuga de pollo Carrefour 5,40 €\nLeche entera Asturiana 6 uds\nTomate frito Orlando..."
                  }
                  className="w-full p-3.5 rounded-2xl border border-stone-200/80 dark:border-white/15 bg-stone-100 dark:bg-white/5 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/50"
                />
                <button
                  type="submit"
                  disabled={importing || !rawText.trim()}
                  className="btn-primary min-h-[48px] px-5 rounded-2xl font-semibold flex items-center gap-2 disabled:opacity-40"
                >
                  <Sparkles className="w-4 h-4" />
                  {importing ? "Extrayendo productos..." : "Importar productos"}
                </button>
              </form>

              {feedback && (
                <div className="rounded-2xl px-4 py-3 text-sm font-medium bg-emerald-500/15 text-emerald-800 dark:text-emerald-200">
                  {feedback}
                </div>
              )}
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="min-h-[54px] px-4 rounded-2xl bg-sky-500/15 hover:bg-sky-500/25 text-sky-700 dark:text-sky-300 font-semibold text-sm flex items-center gap-2 shrink-0"
      >
        <ShoppingBag className="w-4 h-4" />
        <span>Importar Carrefour</span>
      </button>
      {modal}
    </>
  );
}
