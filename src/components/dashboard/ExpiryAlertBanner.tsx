"use client";

import React from "react";
import Link from "next/link";
import { AlertTriangle, ChevronRight } from "lucide-react";

export interface ExpiringItemDTO {
  id: number;
  name: string;
  location: string;
  expiry_date: string;
  days_left: number;
}

function formatDaysLabel(days: number): string {
  if (days < 0) return "caducado";
  if (days === 0) return "hoy";
  if (days === 1) return "mañana";
  return `en ${days} días`;
}

export function ExpiryAlertBanner({ items }: { items: ExpiringItemDTO[] }) {
  if (!items || items.length === 0) return null;

  const summary = items
    .slice(0, 3)
    .map((item) => `${item.name} (${formatDaysLabel(item.days_left)})`)
    .join(", ");

  return (
    <Link
      href="/pantry"
      className="col-span-full flex items-center justify-between gap-4 rounded-2xl bg-amber-500/15 border border-amber-500/40 px-4 py-3.5 text-amber-800 dark:text-amber-200 hover:bg-amber-500/20 transition-colors min-h-[56px]"
    >
      <div className="flex items-center gap-3 min-w-0">
        <AlertTriangle className="w-6 h-6 shrink-0 text-amber-600 dark:text-amber-300" />
        <p className="text-sm sm:text-base font-medium truncate">
          <span className="font-bold">
            {items.length}{" "}
            {items.length === 1 ? "producto caduca pronto:" : "productos caducan pronto:"}
          </span>{" "}
          {summary}
          {items.length > 3 ? ` y ${items.length - 3} más` : ""}
        </p>
      </div>
      <ChevronRight className="w-5 h-5 shrink-0" />
    </Link>
  );
}
