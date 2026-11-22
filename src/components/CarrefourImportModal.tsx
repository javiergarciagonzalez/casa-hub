"use client";

import React, { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Plus, ShoppingBag, Sparkles, Trash2, X } from "lucide-react";
import { AISLE_MAP, type AisleKey } from "@/lib/aisles";

interface FavoriteProductDTO {
  id: number;
  name: string;
  aisle: string;
  image_url: string | null;
  source: string;
  purchase_count: number;
}

interface Props {
  onAddedToShopping?: () => void;
}

export function CarrefourImportButton({ onAddedToShopping }: Props) {
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [rawText, setRawText] = useState("");
  const [importing, setImporting] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [favorites, setFavorites] = useState<FavoriteProductDTO[]>([]);

  useEffect(() => {
    setMounted(true);
  }, []);

  const loadFavorites = useCallback(async () => {
    const res = await fetch("/api/favorites", { cache: "no-store" });
    if (res.ok) {
      setFavorites((await res.json()) as FavoriteProductDTO[]);
    }
  }, []);

  useEffect(() => {
    if (open) void loadFavorites();
  }, [open, loadFavorites]);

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
        setFeedback(`Importados ${data.importedCount} productos habituales.`);
        setRawText("");
        await loadFavorites();
      } else {
        setFeedback(data.error || "No se pudo importar");
      }
    } finally {
      setImporting(false);
    }
  };

  const addToShopping = async (fav: FavoriteProductDTO) => {
    await fetch("/api/shopping", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: fav.name,
        aisle: fav.aisle,
        image_url: fav.image_url,
        quantity: "1",
      }),
    });
    setFeedback(`Añadido "${fav.name}" a la lista de la compra.`);
    onAddedToShopping?.();
  };

  const removeFavorite = async (id: number) => {
    await fetch(`/api/favorites?id=${id}`, { method: "DELETE" });
    setFavorites((prev) => prev.filter((f) => f.id !== id));
  };

  const modal =
    mounted && open
      ? createPortal(
          <div
            className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xl flex items-end sm:items-center justify-center p-3 sm:p-5"
            onClick={() => setOpen(false)}
          >
            <div
              className="w-full max-w-2xl max-h-[88dvh] overflow-y-auto rounded-[32px] bg-white/90 dark:bg-[#0b162c]/92 backdrop-blur-3xl border border-white/80 dark:border-white/15 shadow-2xl p-5 sm:p-6 space-y-5 text-stone-900 dark:text-[#f4fbf9]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="h-10 w-10 rounded-2xl bg-sky-500/15 text-sky-600 dark:text-sky-300 flex items-center justify-center">
                    <ShoppingBag className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-semibold">
                      Importar Carrefour y Habituales
                    </h2>
                    <p className="text-xs text-stone-500 dark:text-slate-400">
                      Alimenta vuestros gustos para recomendar recetas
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
                  rows={5}
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  placeholder={"Pechuga de pollo Carrefour 5,40 €\nLeche entera Asturiana 6 uds\nTomate frito Orlando..."}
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

              <div className="space-y-2.5">
                <h3 className="text-sm font-semibold uppercase tracking-wide text-stone-500 dark:text-slate-400">
                  Vuestros productos habituales ({favorites.length})
                </h3>
                {favorites.length === 0 ? (
                  <p className="text-sm text-stone-500">
                    Todavía no hay productos importados. Pega un pedido arriba para empezar.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {favorites.map((fav) => (
                      <div
                        key={fav.id}
                        className="flex items-center justify-between gap-2 p-3 rounded-2xl bg-stone-100 dark:bg-white/5 border border-stone-200/60 dark:border-white/10"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium truncate">{fav.name}</p>
                          <p className="text-xs text-stone-500">
                            {AISLE_MAP[fav.aisle as AisleKey]?.label || fav.aisle}
                            {fav.purchase_count > 1 ? ` · ${fav.purchase_count}×` : ""}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void addToShopping(fav)}
                          className="min-h-[40px] min-w-[40px] rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 flex items-center justify-center"
                          title="Añadir a la compra"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void removeFavorite(fav.id)}
                          className="min-h-[40px] min-w-[40px] rounded-xl bg-rose-500/10 text-rose-600 flex items-center justify-center"
                          title="Eliminar"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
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
        className="min-h-[48px] px-4 rounded-2xl bg-sky-500/15 hover:bg-sky-500/25 text-sky-700 dark:text-sky-300 font-medium text-sm flex items-center gap-2"
      >
        <ShoppingBag className="w-4 h-4" />
        <span>Carrefour / Habituales</span>
      </button>
      {modal}
    </>
  );
}
