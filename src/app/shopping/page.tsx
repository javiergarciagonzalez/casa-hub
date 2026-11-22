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
    // Optimistic UI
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
    <div className="space-y-6">
      {/* Sticky Quick Add Bar */}
      <form
        onSubmit={handleAdd}
        className="rounded-3xl bg-white border border-stone-200/80 shadow-sm p-4 flex flex-col md:flex-row gap-3"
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
            className="w-24 min-h-[52px] px-3 rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 text-base text-center"
            aria-label="Cantidad"
          />
          <select
            value={aisle}
            onChange={(e) => {
              setAisle(e.target.value as AisleKey);
              setManualAisle(true);
            }}
            className="min-h-[52px] px-3 rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 text-sm font-medium"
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
            className="min-h-[52px] px-5 rounded-2xl btn-primary font-semibold flex items-center gap-2 shrink-0"
          >
            <Plus className="w-5 h-5" />
            <span>Añadir</span>
          </button>
          <CarrefourImportButton onAddedToShopping={() => void loadShopping()} />
        </div>
      </form>

      {/* Staples 1-tap chips */}
      {staples.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-stone-500 px-1">
            Habituales (1 toque)
          </p>
          <div className="flex flex-wrap gap-2">
            {staples.map((staple) => (
              <button
                key={staple.id}
                type="button"
                onClick={() => void handleReactivateStaple(staple)}
                className="min-h-[48px] px-4 rounded-2xl bg-white border border-stone-200/80 shadow-sm hover:bg-stone-100 text-sm font-semibold flex items-center gap-2 transition-colors"
              >
                <Plus className="w-4 h-4 text-emerald-600 dark:text-[#B6EADA]" />
                <span>{staple.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Pending List grouped by aisle */}
      {loading ? (
        <div className="rounded-3xl bg-white border border-stone-200/80 p-8 text-center text-stone-500">
          Cargando lista de la compra...
        </div>
      ) : groupedByAisle.length === 0 ? (
        <div className="rounded-3xl bg-white border border-stone-200/80 p-10 text-center space-y-2">
          <ShoppingCart className="w-10 h-10 mx-auto text-stone-400" />
          <p className="text-lg font-semibold">Lista de la compra vacía</p>
          <p className="text-sm text-stone-500">
            Añade productos arriba o toca un habitual para empezar.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {groupedByAisle.map((group) => (
            <section
              key={group.key}
              className="rounded-3xl bg-white border border-stone-200/80 shadow-sm p-4 lg:p-5 space-y-3"
            >
              <div className="flex items-center justify-between px-1">
                <h2 className="text-base font-bold">{group.label}</h2>
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-stone-100 text-stone-600 num-tabular">
                  {group.items.length}
                </span>
              </div>

              <div className="space-y-2">
                {group.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-2 rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 pr-2"
                  >
                    <button
                      type="button"
                      onClick={() => void handleToggleChecked(item)}
                      className="flex-1 min-h-[56px] px-3.5 py-2 flex items-center gap-3 text-left"
                    >
                      <Circle className="w-6 h-6 text-stone-400 shrink-0" />
                      {item.image_url && (
                        <img
                          src={item.image_url}
                          alt={item.name}
                          className="w-9 h-9 rounded-lg object-cover bg-white shrink-0 border border-stone-200/60"
                        />
                      )}
                      <span className="font-semibold text-base flex-1 truncate">
                        {item.name}
                      </span>
                      <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-white dark:bg-[#162647] border border-stone-200/80 num-tabular shrink-0">
                        {item.quantity}
                      </span>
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
                          item.is_staple === 1 ? "fill-amber-400 text-amber-400" : ""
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
          ))}
        </div>
      )}

      {/* Checked / In Cart Section */}
      {checkedItems.length > 0 && (
        <section className="rounded-3xl bg-white border border-stone-200/80 shadow-sm p-4 lg:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setShowChecked((v) => !v)}
              className="min-h-[48px] px-2 flex items-center gap-2 font-semibold text-base"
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
              className="min-h-[48px] px-4 rounded-xl bg-stone-100 hover:bg-stone-200 text-sm font-semibold flex items-center gap-2"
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
                    className="flex-1 min-h-[52px] px-3.5 py-2 flex items-center gap-3 text-left"
                  >
                    <CheckCircle2 className="w-6 h-6 text-emerald-500 shrink-0" />
                    <span className="font-medium text-sm line-through flex-1 truncate">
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
