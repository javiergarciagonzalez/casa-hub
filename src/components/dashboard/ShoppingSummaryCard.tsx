"use client";

import React from "react";
import Link from "next/link";
import { ShoppingCart } from "lucide-react";

export interface ShoppingSummaryDTO {
  pendingCount: number;
  previewItems: Array<{
    id: number;
    name: string;
    quantity: string;
    aisle: string;
  }>;
}

export function ShoppingSummaryCard({ shopping }: { shopping: ShoppingSummaryDTO }) {
  return (
    <section className="rounded-3xl bg-white border border-stone-200/80 shadow-sm p-5 lg:p-6 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <ShoppingCart className="w-5 h-5 text-stone-500" />
          <h2 className="text-lg font-semibold">Lista de Compra</h2>
          <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-stone-900 text-white dark:bg-[#B6EADA] dark:text-[#060b19] num-tabular">
            {shopping.pendingCount}
          </span>
        </div>
        <Link
          href="/shopping"
          className="text-sm font-medium text-stone-500 hover:text-stone-900 min-h-[48px] flex items-center px-2"
        >
          Abrir →
        </Link>
      </div>

      {shopping.previewItems.length === 0 ? (
        <p className="text-sm text-stone-500 py-3">
          ¡Todo comprado! No hay productos pendientes.
        </p>
      ) : (
        <ul className="space-y-1.5">
          {shopping.previewItems.map((item) => (
            <li
              key={item.id}
              className="flex items-center justify-between gap-2 text-sm px-3 py-2 rounded-xl bg-stone-50 dark:bg-[#0a1326]"
            >
              <span className="font-medium truncate">{item.name}</span>
              <span className="text-xs text-stone-500 num-tabular shrink-0">
                {item.quantity}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
