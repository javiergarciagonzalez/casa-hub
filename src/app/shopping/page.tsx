"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus,
  CheckCircle2,
  Circle,
  Star,
  Trash2,
  ChevronDown,
  ChevronUp,
  ShoppingCart,
  Sparkles,
} from "lucide-react";
import { AISLES, AISLE_MAP, guessAisle, type AisleKey } from "@/lib/aisles";
import { FoodSearchAutocomplete } from "@/components/FoodSearchAutocomplete";
import { CarrefourImportButton } from "@/components/CarrefourImportModal";
import { VisualProductThumb } from "@/components/VisualProductThumb";
import {
  QUICK_WALL_BASICS,
  resolveFoodVisual,
  type QuickVisualBasic,
} from "@/lib/food-visuals";

interface ShoppingItemDTO {
  id: number;
  name: string;
  quantity: string;
  aisle: string;
  is_checked: number;
  is_staple: number;
  image_url?: string | null;
  notes: string | null;
}

export default function ShoppingPage() {
  const [items, setItems] = useState<ShoppingItemDTO[]>([]);
  const [staples, setStaples] = useState<ShoppingItemDTO[]>([]);
  const [name, setName] = useState("");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [quantity, setQuantity] = useState("1");
  const [aisle, setAisle] = useState<AisleKey>("otros");
  const [manualAisle, setManualAisle] = useState(false);
  const [showChecked, setShowChecked] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadShopping = useCallback(async () => {
    try {
      const res = await fetch("/api/shopping", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as {
          items: ShoppingItemDTO[];
          staples: ShoppingItemDTO[];
        };
        setItems(data.items);
        setStaples(data.staples);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadShopping();
    const onVoiceUpdate = () => {
      void loadShopping();
    };
    window.addEventListener("casahub:voice-updated", onVoiceUpdate);
    return () => window.removeEventListener("casahub:voice-updated", onVoiceUpdate);
  }, [loadShopping]);

  const handleNameChange = (val: string) => {
    setName(val);
    if (!manualAisle) {
      setAisle(guessAisle(val));
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const payload = {
      name: name.trim(),
      quantity: quantity.trim() || "1",
      aisle,
      image_url: imageUrl,
    };
    setName("");
    setImageUrl(null);
    setQuantity("1");
    setManualAisle(false);
    setAisle("otros");

    await fetch("/api/shopping", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    void loadShopping();
  };

  const handleQuickBasicTap = async (basic: QuickVisualBasic) => {
    await fetch("/api/shopping", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: basic.name,
        quantity: basic.quantity,
        aisle: basic.aisle,
      }),
    });
    void loadShopping();
  };

  const handleReactivateStaple = async (staple: ShoppingItemDTO) => {
    await fetch(`/api/shopping/${staple.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_checked: 0 }),
    });
    void loadShopping();
  };

  const handleToggleChecked = async (item: ShoppingItemDTO) => {
    const nextChecked = item.is_checked === 1 ? 0 : 1;
    setItems((prev) =>
      prev.map((i) => (i.id === item.id ? { ...i, is_checked: nextChecked } : i))
    );
    await fetch(`/api/shopping/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_checked: nextChecked }),
    });
    void loadShopping();
  };

  const handleToggleStaple = async (item: ShoppingItemDTO) => {
    const nextStaple = item.is_staple === 1 ? 0 : 1;
    setItems((prev) =>
      prev.map((i) => (i.id === item.id ? { ...i, is_staple: nextStaple } : i))
    );
    await fetch(`/api/shopping/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_staple: nextStaple }),
    });
    void loadShopping();
  };

  const handleDelete = async (id: number) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
    await fetch(`/api/shopping/${id}`, { method: "DELETE" });
    void loadShopping();
  };

  const handleClearChecked = async () => {
    await fetch("/api/shopping/clear-checked", { method: "POST" });
    void loadShopping();
  };

  const pendingItems = useMemo(
    () => items.filter((i) => i.is_checked === 0),
    [items]
  );
  const checkedItems = useMemo(
    () => items.filter((i) => i.is_checked === 1),
    [items]
  );

  const pendingNameSet = useMemo(
    () => new Set(pendingItems.map((i) => i.name.toLowerCase().trim())),
    [pendingItems]
  );

  const groupedByAisle = useMemo(() => {
    const groups: Array<{ key: AisleKey; label: string; items: ShoppingItemDTO[] }> = [];
    for (const def of AISLES) {
      const aisleItems = pendingItems.filter((i) => i.aisle === def.key);
      if (aisleItems.length > 0) {
        groups.push({ key: def.key, label: def.label, items: aisleItems });
      }
    }
    const knownKeys = new Set(AISLES.map((a) => a.key));
    const unknownItems = pendingItems.filter(
      (i) => !knownKeys.has(i.aisle as AisleKey)
    );
    if (unknownItems.length > 0) {
      groups.push({ key: "otros", label: "Otros", items: unknownItems });
    }
    return groups;
  }, [pendingItems]);

  return (
    <div className="space-y-5">
      {/* Quick Add Bar */}
      <form
        onSubmit={handleAdd}
        className="rounded-[28px] bg-white border border-stone-200/80 shadow-sm p-4 flex flex-col md:flex-row gap-3"
      >
        <div className="flex-1">
          <FoodSearchAutocomplete
            value={name}
            onChange={(val) => {
              handleNameChange(val);
              setImageUrl(null);
            }}
            onSelectSuggestion={(item) => {
              setName(item.name);
              setImageUrl(item.image_url);
              setAisle(item.aisle as AisleKey);
              setManualAisle(true);
            }}
            placeholder="Añadir producto (ej. Leche, Tomates, Pan...)"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            type="text"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            placeholder="Cant."
            className="w-24 min-h-[54px] px-3 rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 text-base font-semibold text-center"
            aria-label="Cantidad"
          />
          <select
            value={aisle}
            onChange={(e) => {
              setAisle(e.target.value as AisleKey);
              setManualAisle(true);
            }}
            className="min-h-[54px] px-3.5 rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 text-sm font-semibold"
            aria-label="Pasillo"
          >
            {AISLES.map((a) => (
              <option key={a.key} value={a.key}>
                {a.label}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="min-h-[54px] px-6 rounded-2xl btn-primary font-bold flex items-center gap-2 shrink-0"
          >
            <Plus className="w-5 h-5" />
            <span>Añadir</span>
          </button>
          <CarrefourImportButton onAddedToShopping={() => void loadShopping()} />
        </div>
      </form>

      {/* Visual Wall Grid: Básicos & Habituales en 1 Toque */}
      <section className="rounded-[28px] bg-white border border-stone-200/80 shadow-sm p-4 lg:p-5 space-y-3">
        <div className="flex items-center justify-between px-1">
          <p className="text-xs font-bold uppercase tracking-wider text-stone-500">
            Añadir en 1 toque · Básicos e Imprescindibles
          </p>
          <span className="text-xs text-stone-400">Toca cualquier icono</span>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-12 gap-2">
          {QUICK_WALL_BASICS.map((basic) => {
            const alreadyInList = pendingNameSet.has(basic.name.toLowerCase());
            return (
              <button
                key={basic.name}
                type="button"
                disabled={alreadyInList}
                onClick={() => void handleQuickBasicTap(basic)}
                className={`min-h-[76px] rounded-2xl border p-2 flex flex-col items-center justify-center gap-1 text-center transition-all ${
                  alreadyInList
                    ? "bg-emerald-500/12 border-emerald-500/30 opacity-60"
                    : "bg-stone-50 dark:bg-[#0a1326] hover:bg-stone-100 border-stone-200/80 shadow-sm"
                }`}
              >
                <span className="text-3xl leading-none">{basic.emoji}</span>
                <span className="text-xs font-bold leading-tight truncate max-w-full">
                  {basic.name.split(" ")[0]}
                </span>
              </button>
            );
          })}
        </div>

        {staples.length > 0 && (
          <div className="pt-2 flex flex-wrap gap-2">
            {staples.map((staple) => (
              <button
                key={staple.id}
                type="button"
                onClick={() => void handleReactivateStaple(staple)}
                className="min-h-[48px] px-3.5 rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 hover:bg-stone-100 text-sm font-bold flex items-center gap-2 transition-colors"
              >
                <Star className="w-4 h-4 fill-amber-400 text-amber-400 shrink-0" />
                <span>{staple.name}</span>
                <Plus className="w-4 h-4 text-emerald-500" />
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Pending List grouped by aisle with XXL Visual Product Tiles */}
      {loading ? (
        <div className="rounded-3xl bg-white border border-stone-200/80 p-8 text-center text-stone-500">
          Cargando lista de la compra...
        </div>
      ) : groupedByAisle.length === 0 ? (
        <div className="rounded-3xl bg-white border border-stone-200/80 p-10 text-center space-y-2">
          <ShoppingCart className="w-12 h-12 mx-auto text-stone-400" />
          <p className="text-xl font-bold">Lista de la compra vacía</p>
          <p className="text-sm text-stone-500">
            Toca un icono de básicos arriba o di “Oye Siri, apunta…”.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {groupedByAisle.map((group) => {
            const aisleVisual = resolveFoodVisual("", group.key);
            return (
              <section
                key={group.key}
                className="rounded-[28px] bg-white border border-stone-200/80 shadow-sm p-4 lg:p-5 space-y-3"
              >
                <div className="flex items-center justify-between px-1">
                  <h2 className="text-lg font-extrabold flex items-center gap-2">
                    <span className="text-2xl leading-none">{aisleVisual.emoji}</span>
                    <span>{group.label}</span>
                  </h2>
                  <span className="text-xs font-extrabold px-3 py-1 rounded-full bg-stone-100 text-stone-700 num-tabular">
                    {group.items.length}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {group.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center gap-2 rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 pr-2"
                    >
                      <button
                        type="button"
                        onClick={() => void handleToggleChecked(item)}
                        className="flex-1 min-h-[74px] px-3 py-2 flex items-center gap-3.5 text-left"
                      >
                        <Circle className="w-7 h-7 text-stone-400 shrink-0" />
                        <VisualProductThumb
                          name={item.name}
                          aisle={item.aisle}
                          imageUrl={item.image_url}
                          size="md"
                        />
                        <div className="flex-1 min-w-0">
                          <span className="font-bold text-lg block truncate">
                            {item.name}
                          </span>
                          <span className="text-xs font-semibold text-stone-500 num-tabular">
                            Cantidad: {item.quantity}
                          </span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleToggleStaple(item)}
                        className="min-h-[48px] min-w-[48px] rounded-xl flex items-center justify-center text-stone-400 hover:text-amber-500"
                        aria-label="Marcar como habitual"
                        title="Marcar como habitual"
                      >
                        <Star
                          className={`w-5 h-5 ${
                            item.is_staple === 1
                              ? "fill-amber-400 text-amber-400"
                              : ""
                          }`}
                        />
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleDelete(item.id)}
                        className="min-h-[48px] min-w-[48px] rounded-xl flex items-center justify-center text-stone-400 hover:text-rose-600"
                        aria-label={`Eliminar ${item.name}`}
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Checked / In Cart Section */}
      {checkedItems.length > 0 && (
        <section className="rounded-[28px] bg-white border border-stone-200/80 shadow-sm p-4 lg:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setShowChecked((v) => !v)}
              className="min-h-[48px] px-2 flex items-center gap-2 font-bold text-base"
            >
              {showChecked ? (
                <ChevronUp className="w-5 h-5" />
              ) : (
                <ChevronDown className="w-5 h-5" />
              )}
              <span>En el carrito / Comprados ({checkedItems.length})</span>
            </button>

            <button
              type="button"
              onClick={() => void handleClearChecked()}
              className="min-h-[48px] px-4 rounded-xl bg-stone-100 hover:bg-stone-200 text-sm font-bold flex items-center gap-2"
            >
              <Sparkles className="w-4 h-4" />
              Limpiar comprados
            </button>
          </div>

          {showChecked && (
            <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-2">
              {checkedItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center gap-2 rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 pr-2 opacity-75"
                >
                  <button
                    type="button"
                    onClick={() => void handleToggleChecked(item)}
                    className="flex-1 min-h-[56px] px-3.5 py-2 flex items-center gap-3 text-left"
                  >
                    <CheckCircle2 className="w-6 h-6 text-emerald-500 shrink-0" />
                    <span className="font-semibold text-base line-through flex-1 truncate">
                      {item.name}
                    </span>
                    <span className="text-xs text-stone-500 shrink-0">
                      {AISLE_MAP[item.aisle as AisleKey]?.label ?? item.aisle}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(item.id)}
                    className="min-h-[48px] min-w-[48px] rounded-xl flex items-center justify-center text-stone-400 hover:text-rose-600"
                    aria-label={`Eliminar ${item.name}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
