"use client";

import React from "react";
import Link from "next/link";
import { ShoppingCart, Plus, Check } from "lucide-react";
import { VisualProductThumb } from "@/components/VisualProductThumb";
import { QUICK_WALL_BASICS, type QuickVisualBasic } from "@/lib/food-visuals";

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
  onQuickAddBasic?: (basic: QuickVisualBasic) => void;
}

export function ShoppingSummaryCard({
  shopping,
  onCheckItem,
  onQuickAddBasic,
}: ShoppingSummaryCardProps) {
  const pendingNames = new Set(
    shopping.previewItems.map((i) => i.name.toLowerCase().trim())
  );
  const suggestedBasics = QUICK_WALL_BASICS.filter(
    (b) => !pendingNames.has(b.name.toLowerCase())
  ).slice(0, 6);

  return (
    <section className="rounded-[30px] bg-white border border-stone-200/80 shadow-sm p-5 lg:p-6 flex flex-col justify-between gap-4">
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

      {shopping.previewItems.length === 0 ? (
        <div className="rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 p-4 text-center">
          <p className="font-bold text-base">¡Lista al día!</p>
          <p className="text-xs text-stone-500 mt-0.5">
            Toca un básico abajo o di “Oye Siri, apunta…”
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {shopping.previewItems.slice(0, 6).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onCheckItem?.(item.id)}
              className="group min-h-[68px] rounded-2xl bg-stone-50 dark:bg-[#0a1326] hover:bg-emerald-500/10 border border-stone-200/80 p-2.5 flex items-center gap-3 text-left transition-all"
              title="Toca para marcar como comprado"
            >
              <VisualProductThumb
                name={item.name}
                aisle={item.aisle}
                imageUrl={item.image_url}
                size="sm"
              />
              <div className="flex-1 min-w-0">
                <p className="font-bold text-sm lg:text-base leading-tight truncate">
                  {item.name}
                </p>
                <span className="text-xs font-semibold text-stone-500 num-tabular">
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

      {/* 1-Tap Visual Quick Add Strip */}
      {onQuickAddBasic && suggestedBasics.length > 0 && (
        <div className="pt-2 border-t border-stone-200/80">
          <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500 mb-2">
            Añadir rápido en 1 toque
          </p>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {suggestedBasics.map((basic) => (
              <button
                key={basic.name}
                type="button"
                onClick={() => onQuickAddBasic(basic)}
                className="min-h-[64px] rounded-2xl bg-stone-50 dark:bg-[#0a1326] hover:bg-stone-100 border border-stone-200/80 p-1.5 flex flex-col items-center justify-center gap-1 text-center"
              >
                <span className="text-2xl leading-none">{basic.emoji}</span>
                <span className="text-[11px] font-bold leading-tight truncate max-w-full inline-flex items-center gap-0.5">
                  <Plus className="w-3 h-3 text-emerald-500 shrink-0" />
                  {basic.name.split(" ")[0]}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
