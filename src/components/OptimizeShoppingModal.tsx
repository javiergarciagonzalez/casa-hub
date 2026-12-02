"use client";

import React, { useState } from "react";
import { Check, Loader2, Sparkles, Trash2, X } from "lucide-react";
import { AISLES, type AisleKey } from "@/lib/aisles";
import type {
  OptimizedShoppingItem,
  OptimizeShoppingResult,
} from "@/lib/shopping-optimizer";

interface OptimizeShoppingModalProps {
  open: boolean;
  loading: boolean;
  error: string;
  result: OptimizeShoppingResult | null;
  onClose: () => void;
  onApply: (items: OptimizedShoppingItem[]) => Promise<void>;
}

export function OptimizeShoppingModal({
  open,
  loading,
  error,
  result,
  onClose,
  onApply,
}: OptimizeShoppingModalProps) {
  const [editableItems, setEditableItems] = useState<OptimizedShoppingItem[]>(
    []
  );
  const [applying, setApplying] = useState(false);

  React.useEffect(() => {
    setEditableItems(result?.items ?? []);
  }, [result]);

  if (!open) return null;

  const visibleItems = editableItems;

  const handleConfirm = async () => {
    if (visibleItems.length === 0) return;
    setApplying(true);
    try {
      await onApply(visibleItems);
      onClose();
    } finally {
      setApplying(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl h-[86dvh] rounded-3xl bg-white dark:bg-[#0f1b33] border border-stone-200/80 dark:border-[#1e3358] shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="shrink-0 p-4 sm:p-5 border-b border-stone-200/80 dark:border-[#1e3358] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-10 h-10 rounded-2xl bg-amber-500/15 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h3 className="text-lg font-bold leading-tight">
                Lista sugerida para el súper
              </h3>
              <p className="text-xs text-stone-500 dark:text-[#9bb3cc] truncate">
                Agrupa duplicados y convierte cantidades de receta
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] rounded-xl bg-stone-100 dark:bg-[#162647] flex items-center justify-center shrink-0"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
          {loading ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3 text-center">
              <Loader2 className="w-8 h-8 animate-spin text-amber-500" />
              <p className="font-bold text-base">
                Analizando tu lista de la compra...
              </p>
              <p className="text-xs text-stone-500 dark:text-[#9bb3cc]">
                Unificando ingredientes repetidos y revisando tu despensa
              </p>
            </div>
          ) : error ? (
            <div className="rounded-2xl bg-rose-500/15 border border-rose-500/30 p-4 text-sm font-semibold text-rose-700 dark:text-rose-200">
              {error}
            </div>
          ) : result ? (
            <>
              <div className="rounded-2xl bg-amber-500/10 border border-amber-500/30 p-3.5 flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                  {result.summary}
                </p>
                <span className="text-xs font-extrabold px-2.5 py-1 rounded-full bg-white/80 dark:bg-[#162647] num-tabular">
                  {result.originalCount} → {visibleItems.length}
                </span>
              </div>

              <div className="space-y-2">
                {editableItems.map((item, idx) => (
                  <div
                    key={`${item.name}-${idx}`}
                    className="rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 dark:border-[#1e3358] px-3.5 py-2.5 flex items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm sm:text-base">
                          {item.name}
                        </span>
                        <span className="px-2 py-0.5 rounded-lg bg-white dark:bg-[#162647] border border-stone-200/70 dark:border-[#1e3358] text-xs font-extrabold num-tabular">
                          {item.quantity}
                        </span>
                        {item.in_pantry && (
                          <span className="px-2 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold">
                            Ya en despensa: {item.in_pantry}
                          </span>
                        )}
                      </div>
                      <select
                        value={item.aisle}
                        onChange={(e) => {
                          const nextAisle = e.target.value as AisleKey;
                          setEditableItems((prev) =>
                            prev.map((it, i) =>
                              i === idx ? { ...it, aisle: nextAisle } : it
                            )
                          );
                        }}
                        className="min-h-[32px] px-2 rounded-lg bg-white dark:bg-[#162647] border border-stone-200/80 dark:border-[#1e3358] text-xs font-semibold text-stone-600 dark:text-[#9bb3cc]"
                        aria-label={`Categoría de ${item.name}`}
                      >
                        {AISLES.map((a) => (
                          <option key={a.key} value={a.key}>
                            {a.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setEditableItems((prev) =>
                          prev.filter((_, i) => i !== idx)
                        )
                      }
                      className="min-h-[44px] min-w-[44px] rounded-xl text-stone-400 hover:text-rose-600 flex items-center justify-center shrink-0"
                      title="Quitar de la sugerencia"
                      aria-label={`Quitar ${item.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </>
          ) : null}
        </div>

        {/* Footer */}
        <div className="shrink-0 p-4 sm:p-5 border-t border-stone-200/80 dark:border-[#1e3358] flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] px-4 rounded-2xl bg-stone-100 dark:bg-[#162647] font-semibold text-sm"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={loading || applying || visibleItems.length === 0}
            onClick={() => void handleConfirm()}
            className="min-h-[48px] px-5 rounded-2xl btn-primary font-bold text-sm flex items-center gap-2 disabled:opacity-50"
          >
            <Check className="w-4 h-4" />
            {applying
              ? "Sobrescribiendo..."
              : `Sobrescribir lista (${visibleItems.length})`}
          </button>
        </div>
      </div>
    </div>
  );
}
