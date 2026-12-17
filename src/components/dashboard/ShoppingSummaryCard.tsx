"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ShoppingCart, Check, Mic, Plus } from "lucide-react";
import { VisualProductThumb } from "@/components/VisualProductThumb";
import { useWallHub } from "@/context/WallHubContext";

const QUICK_OUT_ITEMS = [
  { label: "Leche", emoji: "🥛", aisle: "lacteos", qty: "1 L" },
  { label: "Huevos", emoji: "🥚", aisle: "lacteos", qty: "1 docena" },
  { label: "Pan", emoji: "🍞", aisle: "panaderia", qty: "1 barra" },
  { label: "Café", emoji: "☕", aisle: "despensa", qty: "1" },
  { label: "Aguacates", emoji: "🥑", aisle: "fruta_verdura", qty: "2" },
  { label: "Papel cocina", emoji: "🧻", aisle: "limpieza", qty: "1 pack" },
];

export interface ShoppingSummaryDTO {
  pendingCount: number;
  previewItems: Array<{
    id: number;
    name: string;
    quantity: string;
    aisle: string;
    image_url?: string | null;
  }>;
}

interface ShoppingSummaryCardProps {
  shopping: ShoppingSummaryDTO;
  onCheckItem?: (id: number) => void;
  onQuickAdd?: (item: { name: string; quantity: string; aisle: string }) => Promise<void> | void;
}

export function ShoppingSummaryCard({
  shopping,
  onCheckItem,
  onQuickAdd,
}: ShoppingSummaryCardProps) {
  const { setVoiceModalOpen } = useWallHub();
  const [addingName, setAddingName] = useState<string | null>(null);

  const handleChipTap = async (chip: (typeof QUICK_OUT_ITEMS)[number]) => {
    if (!onQuickAdd || addingName) return;
    setAddingName(chip.label);
    try {
      await onQuickAdd({
        name: chip.label,
        quantity: chip.qty,
        aisle: chip.aisle,
      });
    } finally {
      setTimeout(() => setAddingName(null), 500);
    }
  };

  return (
    <section className="h-full rounded-[28px] bg-white border border-stone-200/80 shadow-sm p-4 lg:p-5 flex flex-col gap-3 min-h-0">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <ShoppingCart className="w-5 h-5 text-emerald-600 dark:text-[#B6EADA]" />
          <h2 className="text-lg font-bold">Lista de la Compra</h2>
          <span className="px-2.5 py-0.5 text-xs font-extrabold rounded-full bg-stone-900 text-white dark:bg-[#B6EADA] dark:text-[#060b19] num-tabular">
            {shopping.pendingCount}
          </span>
        </div>
        <Link
          href="/shopping"
          className="text-sm font-bold text-stone-600 dark:text-[#B6EADA] hover:underline min-h-[48px] flex items-center px-2"
        >
          Ver todo →
        </Link>
      </div>

      {/* 1-Tap "Se acaba de gastar" Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 shrink-0">
        <button
          type="button"
          onClick={() => setVoiceModalOpen(true)}
          className="min-h-[38px] px-3 rounded-xl bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border border-emerald-500/30 text-xs font-bold flex items-center gap-1.5 shrink-0"
        >
          <Mic className="w-3.5 h-3.5" />
          Dictar
        </button>
        {QUICK_OUT_ITEMS.map((chip) => {
          const isAdding = addingName === chip.label;
          return (
            <button
              key={chip.label}
              type="button"
              onClick={() => void handleChipTap(chip)}
              className={`min-h-[38px] px-2.5 rounded-xl border text-xs font-semibold flex items-center gap-1 shrink-0 transition-colors ${
                isAdding
                  ? "bg-emerald-600 text-white border-emerald-600"
                  : "bg-stone-50 dark:bg-[#0a1326] border-stone-200/80 hover:bg-stone-100"
              }`}
              title={`Añadir ${chip.label} a la compra`}
            >
              <span>{chip.emoji}</span>
              <span>{chip.label}</span>
              <Plus className="w-3 h-3 opacity-60" />
            </button>
          );
        })}
      </div>

      {shopping.previewItems.length === 0 ? (
        <div className="rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 p-5 text-center">
          <p className="font-bold text-base">Lista vacía</p>
          <p className="text-xs text-stone-500 mt-1">
            Añade productos en Compra o di “Oye Siri, apunta…”
          </p>
        </div>
      ) : (
        <div className="flex-1 min-h-0 grid grid-cols-1 sm:grid-cols-2 auto-rows-max content-start gap-2.5 overflow-y-auto no-scrollbar pr-0.5">
          {shopping.previewItems.slice(0, 8).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onCheckItem?.(item.id)}
              className="group min-h-[64px] w-full rounded-2xl bg-stone-50 dark:bg-[#0a1326] hover:bg-emerald-500/10 border border-stone-200/80 p-2.5 flex items-center gap-2.5 text-left transition-all overflow-hidden"
              title={`${item.name} — Toca para marcar como completado`}
            >
              <VisualProductThumb
                name={item.name}
                aisle={item.aisle}
                imageUrl={item.image_url}
                size="sm"
              />
              <div className="flex-1 min-w-0">
                <p className="font-bold text-sm leading-snug line-clamp-2 break-words">
                  {item.name}
                </p>
                <span className="text-xs font-semibold text-stone-500 num-tabular block truncate mt-0.5">
                  {item.quantity}
                </span>
              </div>
              <span className="w-9 h-9 rounded-xl border border-stone-300 dark:border-white/20 flex items-center justify-center text-stone-400 group-hover:bg-emerald-500 group-hover:text-white group-hover:border-emerald-500 shrink-0 transition-colors">
                <Check className="w-4 h-4" />
              </span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
