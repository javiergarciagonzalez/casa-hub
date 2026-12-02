"use client";

import React, { useEffect, useState } from "react";
import { Check, Minus, PackageCheck, Plus, X } from "lucide-react";
import type { PantryItemDTO } from "@/lib/repos/pantry";
import { parseQuantityAndUnit } from "@/lib/pantry-quick-add";

export interface PantryQuickDraft {
  name: string;
  quantity?: string | number | null;
  unit?: string | null;
  aisle?: string;
  image_url?: string | null;
}

const LOCATIONS = [
  { key: "pantry", label: "🗄️ Despensa" },
  { key: "fridge", label: "❄️ Nevera" },
  { key: "freezer", label: "🧊 Congelador" },
] as const;

const UNIT_PRESETS = ["ud", "g", "kg", "ml", "l", "pack"];

interface AddToPantryModalProps {
  draft: PantryQuickDraft | null;
  existingItem?: PantryItemDTO;
  showMarkShoppingChecked?: boolean;
  onClose: () => void;
  onSaved: (result: {
    item: PantryItemDTO;
    markShoppingChecked: boolean;
  }) => void;
}

export function AddToPantryModal({
  draft,
  existingItem,
  showMarkShoppingChecked = false,
  onClose,
  onSaved,
}: AddToPantryModalProps) {
  const [name, setName] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [unit, setUnit] = useState("ud");
  const [location, setLocation] = useState<string>("pantry");
  const [updateMode, setUpdateMode] = useState<"add" | "set">("add");
  const [markShoppingChecked, setMarkShoppingChecked] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!draft) return;
    const parsed = parseQuantityAndUnit(draft.quantity, draft.unit);
    setName(draft.name);
    setQuantity(parsed.quantity);
    setUnit(existingItem?.unit || parsed.unit);
    setLocation(existingItem?.location || "pantry");
    setUpdateMode("add");
    setMarkShoppingChecked(true);
    setError("");
  }, [draft, existingItem]);

  if (!draft) return null;

  const stepAmount = unit === "g" || unit === "ml" ? 50 : 1;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    setError("");

    try {
      const safeQty = Number.isFinite(quantity) && quantity >= 0 ? quantity : 1;
      let savedItem: PantryItemDTO | null = null;

      if (existingItem) {
        const nextQty =
          updateMode === "add"
            ? Number((existingItem.quantity + safeQty).toFixed(2))
            : safeQty;
        const res = await fetch(`/api/pantry/${existingItem.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            quantity: nextQty,
            unit: unit.trim() || "ud",
            location,
          }),
        });
        if (!res.ok) {
          throw new Error("No se pudo actualizar la despensa");
        }
        savedItem = (await res.json()) as PantryItemDTO;
      } else {
        const res = await fetch("/api/pantry", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: name.trim(),
            quantity: safeQty,
            unit: unit.trim() || "ud",
            location,
            aisle: draft.aisle,
            image_url: draft.image_url ?? null,
          }),
        });
        if (!res.ok) {
          throw new Error("No se pudo guardar en la despensa");
        }
        savedItem = (await res.json()) as PantryItemDTO;
      }

      onSaved({ item: savedItem, markShoppingChecked });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al guardar");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[90] bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-3xl bg-white dark:bg-[#0f1b33] border border-stone-200/80 dark:border-[#1e3358] p-5 sm:p-6 space-y-4 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-10 h-10 rounded-2xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
              <PackageCheck className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h3 className="text-lg font-bold leading-tight">
                Ya lo tengo en despensa
              </h3>
              <p className="text-xs text-stone-500 dark:text-[#9bb3cc] truncate">
                Indica cuánto tienes disponible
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

        {existingItem && (
          <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/30 p-3 space-y-2">
            <p className="text-xs font-bold text-emerald-800 dark:text-emerald-200">
              Ya tienes{" "}
              <span className="num-tabular">
                {existingItem.quantity} {existingItem.unit}
              </span>{" "}
              de «{existingItem.name}»
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setUpdateMode("add")}
                className={`min-h-[38px] rounded-xl text-xs font-bold border transition-colors ${
                  updateMode === "add"
                    ? "bg-emerald-600 text-white border-transparent"
                    : "bg-white dark:bg-[#0a1326] border-stone-200/80 dark:border-[#1e3358]"
                }`}
              >
                Sumar (+{quantity})
              </button>
              <button
                type="button"
                onClick={() => setUpdateMode("set")}
                className={`min-h-[38px] rounded-xl text-xs font-bold border transition-colors ${
                  updateMode === "set"
                    ? "bg-emerald-600 text-white border-transparent"
                    : "bg-white dark:bg-[#0a1326] border-stone-200/80 dark:border-[#1e3358]"
                }`}
              >
                Dejar en {quantity} {unit}
              </button>
            </div>
          </div>
        )}

        <div className="space-y-1.5">
          <label className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-[#9bb3cc]">
            Ingrediente / Producto
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={Boolean(existingItem)}
            className="w-full min-h-[48px] px-4 rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 dark:border-[#1e3358] text-sm font-semibold disabled:opacity-70"
            required
          />
        </div>

        {/* Quantity + Unit */}
        <div className="space-y-2">
          <label className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-[#9bb3cc]">
            Cantidad que tienes
          </label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setQuantity((q) => Math.max(0, Number((q - stepAmount).toFixed(2))))
              }
              className="w-12 h-12 rounded-2xl bg-stone-100 dark:bg-[#162647] flex items-center justify-center shrink-0"
              aria-label="Restar cantidad"
            >
              <Minus className="w-5 h-5" />
            </button>
            <input
              type="number"
              step="any"
              min="0"
              value={quantity}
              onChange={(e) => setQuantity(Number(e.target.value))}
              className="w-24 min-h-[48px] px-3 rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 dark:border-[#1e3358] text-center font-extrabold text-base num-tabular"
            />
            <button
              type="button"
              onClick={() =>
                setQuantity((q) => Number((q + stepAmount).toFixed(2)))
              }
              className="w-12 h-12 rounded-2xl bg-stone-100 dark:bg-[#162647] flex items-center justify-center shrink-0"
              aria-label="Sumar cantidad"
            >
              <Plus className="w-5 h-5" />
            </button>
            <input
              type="text"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              placeholder="ud"
              className="flex-1 min-w-0 min-h-[48px] px-3 rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 dark:border-[#1e3358] text-sm font-bold text-center"
              aria-label="Unidad"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {UNIT_PRESETS.map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => setUnit(u)}
                className={`min-h-[34px] px-3 rounded-xl text-xs font-bold border ${
                  unit === u
                    ? "bg-stone-900 text-white dark:bg-[#B6EADA] dark:text-[#060b19] border-transparent"
                    : "bg-stone-50 dark:bg-[#0a1326] border-stone-200/80 dark:border-[#1e3358] text-stone-600 dark:text-[#9bb3cc]"
                }`}
              >
                {u}
              </button>
            ))}
          </div>
        </div>

        {/* Location */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-[#9bb3cc]">
            Dónde está guardado
          </label>
          <div className="grid grid-cols-3 gap-2">
            {LOCATIONS.map((loc) => (
              <button
                key={loc.key}
                type="button"
                onClick={() => setLocation(loc.key)}
                className={`min-h-[44px] px-2 rounded-2xl text-xs font-bold border transition-colors ${
                  location === loc.key
                    ? "bg-stone-900 text-white dark:bg-[#B6EADA] dark:text-[#060b19] border-transparent"
                    : "bg-stone-50 dark:bg-[#0a1326] border-stone-200/80 dark:border-[#1e3358] text-stone-700 dark:text-[#9bb3cc]"
                }`}
              >
                {loc.label}
              </button>
            ))}
          </div>
        </div>

        {showMarkShoppingChecked && (
          <button
            type="button"
            onClick={() => setMarkShoppingChecked((v) => !v)}
            className="w-full min-h-[44px] px-3.5 rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 dark:border-[#1e3358] flex items-center gap-3 text-left"
          >
            <span
              className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 border ${
                markShoppingChecked
                  ? "bg-emerald-600 border-emerald-600 text-white"
                  : "border-stone-300 dark:border-[#1e3358]"
              }`}
            >
              {markShoppingChecked && <Check className="w-4 h-4" />}
            </span>
            <span className="text-xs font-semibold text-stone-700 dark:text-[#f4fbf9]">
              Marcar también como comprado en la lista
            </span>
          </button>
        )}

        {error && (
          <p className="text-xs font-semibold text-rose-600 dark:text-rose-300">
            {error}
          </p>
        )}

        <div className="flex gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] px-4 rounded-2xl bg-stone-100 dark:bg-[#162647] font-semibold text-sm"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="flex-1 min-h-[48px] px-5 rounded-2xl btn-primary font-bold text-sm flex items-center justify-center gap-2"
          >
            <PackageCheck className="w-4 h-4" />
            {saving ? "Guardando..." : "Guardar en despensa"}
          </button>
        </div>
      </form>
    </div>
  );
}
