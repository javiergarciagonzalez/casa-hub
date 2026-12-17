"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Plus,
  Minus,
  ShoppingCart,
  Trash2,
  Refrigerator,
  AlertTriangle,
  X,
  Camera,
  Package,
} from "lucide-react";
import type { PantryItemDTO } from "@/lib/repos/pantry";
import { FoodSearchAutocomplete } from "@/components/FoodSearchAutocomplete";
import { VisualProductThumb } from "@/components/VisualProductThumb";
import { PantryScanModal } from "@/components/PantryScanModal";

type FilterTab = "all" | "fridge" | "freezer" | "pantry" | "expiring";

function addDaysToToday(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function getExpiryBadge(daysLeft: number | null) {
  if (daysLeft === null) return null;
  if (daysLeft <= 0) {
    return {
      text: daysLeft < 0 ? "Caducado" : "Caduca hoy",
      cls: "bg-rose-500/15 text-rose-700 dark:text-rose-300",
    };
  }
  if (daysLeft <= 3) {
    return {
      text: daysLeft === 1 ? "Caduca mañana" : `En ${daysLeft} días`,
      cls: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
    };
  }
  return {
    text: `En ${daysLeft} días`,
    cls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  };
}

function PantryContent() {
  const searchParams = useSearchParams();
  const scanParam = searchParams.get("scan");

  const [items, setItems] = useState<PantryItemDTO[]>([]);
  const [tab, setTab] = useState<FilterTab>("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);
  const [tupperOpen, setTupperOpen] = useState(false);
  const [tupperName, setTupperName] = useState("");
  const [recentMealTitles, setRecentMealTitles] = useState<string[]>([]);
  const [toast, setToast] = useState("");
  const [zeroPromptItem, setZeroPromptItem] = useState<PantryItemDTO | null>(null);

  // Form state
  const [name, setName] = useState("");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [location, setLocation] = useState<"fridge" | "freezer" | "pantry">("fridge");
  const [quantity, setQuantity] = useState(1);
  const [unit, setUnit] = useState("ud");
  const [expiryDate, setExpiryDate] = useState("");

  const loadPantry = useCallback(async () => {
    const res = await fetch("/api/pantry?location=all", { cache: "no-store" });
    if (res.ok) {
      setItems((await res.json()) as PantryItemDTO[]);
    }
  }, []);

  useEffect(() => {
    if (scanParam === "1") {
      setScanOpen(true);
    }
  }, [scanParam]);

  useEffect(() => {
    void loadPantry();
    const yesterday = addDaysToToday(-1);
    const today = addDaysToToday(0);
    fetch(`/api/meals?start=${yesterday}&end=${today}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : []))
      .then((meals: Array<{ recipe?: { title: string } | null; custom_title?: string | null }>) => {
        const titles = meals
          .map((m) => m.recipe?.title || m.custom_title || "")
          .filter(Boolean);
        setRecentMealTitles(Array.from(new Set(titles)));
      })
      .catch(() => {});
    const onVoiceUpdate = () => {
      void loadPantry();
    };
    window.addEventListener("casahub:voice-updated", onVoiceUpdate);
    return () => window.removeEventListener("casahub:voice-updated", onVoiceUpdate);
  }, [loadPantry]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3000);
  };

  const filteredItems = useMemo(() => {
    if (tab === "all") return items;
    if (tab === "expiring") {
      return items.filter((i) => i.days_left !== null && i.days_left <= 5);
    }
    return items.filter((i) => i.location === tab);
  }, [items, tab]);

  const handleAdjustQty = async (item: PantryItemDTO, delta: number) => {
    const nextQty = Math.max(0, Number((item.quantity + delta).toFixed(2)));
    setItems((prev) =>
      prev.map((i) => (i.id === item.id ? { ...i, quantity: nextQty } : i))
    );
    await fetch(`/api/pantry/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ quantity: nextQty }),
    });
    if (nextQty === 0) {
      setZeroPromptItem(item);
    }
    void loadPantry();
  };

  const handleSetStockLevel = async (
    item: PantryItemDTO,
    level: "ok" | "low" | "empty"
  ) => {
    if (level === "empty") {
      setZeroPromptItem(item);
    }
    setItems((prev) =>
      prev.map((i) =>
        i.id === item.id
          ? { ...i, stock_level: level, quantity: level === "empty" ? 0 : Math.max(1, i.quantity) }
          : i
      )
    );
    await fetch(`/api/pantry/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        stock_level: level,
        ...(level === "empty" ? { quantity: 0 } : item.quantity <= 0 ? { quantity: 1 } : {}),
      }),
    });
    void loadPantry();
  };

  const handleSaveTupper = async (titleToSave: string) => {
    const clean = titleToSave.trim();
    if (!clean) return;
    const res = await fetch("/api/pantry", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: clean.toLowerCase().startsWith("tupper") ? clean : `Tupper: ${clean}`,
        location: "fridge",
        quantity: 1,
        unit: "ud",
        expiry_date: addDaysToToday(3),
        stock_level: "ok",
      }),
    });
    if (res.ok) {
      setTupperName("");
      setTupperOpen(false);
      showToast(`Tupper guardado en nevera (caduca en 3 días)`);
      void loadPantry();
    }
  };

  const handleSendToShopping = async (item: PantryItemDTO) => {
    const res = await fetch("/api/shopping", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: item.name,
        quantity: `1 ${item.unit}`.trim(),
        aisle: item.aisle,
        image_url: item.image_url,
      }),
    });
    if (res.ok) {
      showToast(`"${item.name}" añadido a la lista de la compra`);
    }
  };

  const handleDelete = async (id: number) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
    await fetch(`/api/pantry/${id}`, { method: "DELETE" });
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const res = await fetch("/api/pantry", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: name.trim(),
        location,
        quantity,
        unit,
        image_url: imageUrl,
        expiry_date: expiryDate || null,
      }),
    });
    if (res.ok) {
      setName("");
      setImageUrl(null);
      setQuantity(1);
      setUnit("ud");
      setExpiryDate("");
      setModalOpen(false);
      void loadPantry();
    }
  };

  return (
    <div className="space-y-5">
      {/* Tabs + Add button */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { key: "all", label: "Todos" },
              { key: "fridge", label: "❄️ Nevera" },
              { key: "freezer", label: "🧊 Congelador" },
              { key: "pantry", label: "🥫 Despensa" },
              { key: "expiring", label: "⚠️ Caducan pronto" },
            ] as Array<{ key: FilterTab; label: string }>
          ).map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`min-h-[52px] px-4 rounded-2xl border text-sm font-bold transition-colors ${
                tab === t.key
                  ? "bg-stone-900 text-white border-stone-900 dark:bg-[#B6EADA] dark:text-[#060b19]"
                  : "bg-white border-stone-200/80 text-stone-700"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setTupperOpen(true)}
            className="min-h-[54px] px-4 rounded-2xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-900 dark:text-amber-200 border border-amber-500/35 font-bold text-sm flex items-center justify-center gap-2"
          >
            <Package className="w-5 h-5" />
            Meter tupper
          </button>
          <button
            type="button"
            onClick={() => setScanOpen(true)}
            className="min-h-[54px] px-5 rounded-2xl border border-stone-200/80 bg-white dark:bg-[#162647] dark:border-slate-700 font-bold text-sm flex items-center justify-center gap-2"
          >
            <Camera className="w-5 h-5" />
            Escanear foto
          </button>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="min-h-[54px] px-6 rounded-2xl btn-primary font-bold text-sm flex items-center justify-center gap-2"
          >
            <Plus className="w-5 h-5" />
            Añadir producto
          </button>
        </div>
      </div>

      {toast && (
        <div className="rounded-2xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-800 dark:text-emerald-200 px-4 py-3 font-semibold text-sm">
          {toast}
        </div>
      )}

      {zeroPromptItem && (
        <div className="rounded-2xl bg-rose-500/15 border border-rose-500/35 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-bold text-rose-900 dark:text-rose-200">
            Se ha acabado <strong>{zeroPromptItem.name}</strong>. ¿Lo apuntamos a la compra y lo quitamos de la despensa?
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={async () => {
                const target = zeroPromptItem;
                setZeroPromptItem(null);
                await handleSendToShopping(target);
                await handleDelete(target.id);
              }}
              className="min-h-[40px] px-4 rounded-xl bg-rose-600 text-white font-bold text-xs flex items-center gap-1.5"
            >
              <ShoppingCart className="w-4 h-4" />
              Sí, pasar a Compra
            </button>
            <button
              type="button"
              onClick={() => setZeroPromptItem(null)}
              className="min-h-[40px] px-3 rounded-xl bg-white dark:bg-[#162647] text-xs font-semibold"
            >
              Cerrar
            </button>
          </div>
        </div>
      )}

      {/* Items Grid (lg:grid-cols-3 fits 1180x820 iPad Air 4 horizontally!) */}
      {filteredItems.length === 0 ? (
        <div className="rounded-3xl bg-white border border-stone-200/80 p-10 text-center space-y-2">
          <Refrigerator className="w-12 h-12 mx-auto text-stone-400" />
          <p className="text-xl font-bold">Sin productos en esta vista</p>
          <p className="text-sm text-stone-500">
            Añade productos o di “Oye Siri, añade 2 litros de leche en la nevera”.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredItems.map((item) => {
            const badge = getExpiryBadge(item.days_left);
            return (
              <article
                key={item.id}
                className="rounded-[28px] bg-white border border-stone-200/80 shadow-sm p-5 flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <VisualProductThumb
                      name={item.name}
                      aisle={item.aisle}
                      imageUrl={item.image_url}
                      size="lg"
                    />
                    <div className="min-w-0">
                      <h2 className="text-lg font-extrabold leading-tight truncate">
                        {item.name}
                      </h2>
                      <span className="mt-1 inline-block text-xs font-semibold text-stone-500">
                        {item.location === "fridge"
                          ? "❄️ Nevera"
                          : item.location === "freezer"
                            ? "🧊 Congelador"
                            : "🥫 Despensa"}
                      </span>
                    </div>
                  </div>

                  {badge && (
                    <span
                      className={`text-xs font-bold px-2.5 py-1 rounded-full inline-flex items-center gap-1 shrink-0 ${badge.cls}`}
                    >
                      {item.days_left !== null && item.days_left <= 3 && (
                        <AlertTriangle className="w-3.5 h-3.5" />
                      )}
                      {badge.text}
                    </span>
                  )}
                </div>

                {/* Traffic-light quick stock mode */}
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { k: "ok", label: "🟢 Hay", activeCls: "bg-emerald-500/20 border-emerald-500 text-emerald-800 dark:text-emerald-200" },
                      { k: "low", label: "🟡 Poco", activeCls: "bg-amber-500/20 border-amber-500 text-amber-800 dark:text-amber-200" },
                      { k: "empty", label: "🔴 Agotado", activeCls: "bg-rose-500/20 border-rose-500 text-rose-800 dark:text-rose-200" },
                    ] as const
                  ).map((st) => {
                    const currentLevel =
                      item.quantity <= 0
                        ? "empty"
                        : item.stock_level === "low"
                          ? "low"
                          : "ok";
                    const isActive = currentLevel === st.k;
                    return (
                      <button
                        key={st.k}
                        type="button"
                        onClick={() => void handleSetStockLevel(item, st.k)}
                        className={`min-h-[36px] rounded-xl border text-xs font-bold transition-colors ${
                          isActive
                            ? st.activeCls
                            : "bg-stone-50 dark:bg-[#0a1326] border-stone-200/70 text-stone-500"
                        }`}
                      >
                        {st.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleAdjustQty(item, -1)}
                      className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-stone-100 hover:bg-stone-200 flex items-center justify-center shrink-0"
                      aria-label="Restar"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="min-w-[54px] text-center font-extrabold text-base num-tabular">
                      {item.quantity} {item.unit}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleAdjustQty(item, 1)}
                      className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-stone-100 hover:bg-stone-200 flex items-center justify-center shrink-0"
                      aria-label="Sumar"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleSendToShopping(item)}
                      className="min-h-[44px] px-3 rounded-xl bg-stone-900 text-white dark:bg-[#B6EADA] dark:text-[#060b19] font-bold text-xs flex items-center gap-1.5"
                      title="Enviar a la compra"
                    >
                      <ShoppingCart className="w-4 h-4" />
                      <span>Compra</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(item.id)}
                      className="min-h-[44px] min-w-[44px] w-11 h-11 rounded-xl bg-stone-100 text-rose-600 flex items-center justify-center shrink-0"
                      aria-label={`Eliminar ${item.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Add Pantry Item Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setModalOpen(false)}
        >
          <form
            onSubmit={handleCreate}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-white border border-stone-200/80 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-bold">Añadir a inventario</h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="min-h-[48px] min-w-[48px] rounded-xl bg-stone-100 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <FoodSearchAutocomplete
              value={name}
              onChange={(val) => {
                setName(val);
                setImageUrl(null);
              }}
              onSelectSuggestion={(item) => {
                setName(item.name);
                setImageUrl(item.image_url);
              }}
              placeholder="Ej: Pechuga de pollo, Leche..."
            />

            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { k: "fridge", l: "❄️ Nevera" },
                  { k: "freezer", l: "🧊 Congel." },
                  { k: "pantry", l: "🥫 Despensa" },
                ] as const
              ).map((loc) => (
                <button
                  key={loc.k}
                  type="button"
                  onClick={() => setLocation(loc.k)}
                  className={`min-h-[48px] rounded-xl border text-xs font-semibold ${
                    location === loc.k
                      ? "bg-stone-900 text-white border-stone-900 dark:bg-[#B6EADA] dark:text-[#060b19]"
                      : "bg-stone-50 dark:bg-[#0a1326] border-stone-200/80"
                  }`}
                >
                  {loc.l}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <input
                type="number"
                min={0}
                step="0.5"
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
                className="min-h-[48px] px-3 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 num-tabular"
              />
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="min-h-[48px] px-3 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80"
              >
                <option value="ud">ud</option>
                <option value="g">g</option>
                <option value="kg">kg</option>
                <option value="L">L</option>
                <option value="pack">pack</option>
              </select>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-stone-500 block">
                Caducidad rápida
              </label>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: "+3 días", val: addDaysToToday(3) },
                  { label: "+7 días", val: addDaysToToday(7) },
                  { label: "+14 días", val: addDaysToToday(14) },
                  { label: "+1 mes", val: addDaysToToday(30) },
                  { label: "Sin fecha", val: "" },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setExpiryDate(preset.val)}
                    className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold border ${
                      expiryDate === preset.val
                        ? "bg-stone-900 text-white border-stone-900 dark:bg-[#B6EADA] dark:text-[#060b19]"
                        : "bg-stone-50 dark:bg-[#0a1326] border-stone-200/80"
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <input
                type="date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="w-full min-h-[48px] px-3 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80"
              />
            </div>

            <button
              type="submit"
              className="w-full min-h-[52px] rounded-2xl btn-primary font-semibold"
            >
              Guardar producto
            </button>
          </form>
        </div>
      )}
      <PantryScanModal
        open={scanOpen}
        onClose={() => setScanOpen(false)}
        onAdded={(count) => {
          setScanOpen(false);
          if (count > 0) {
            showToast(`${count} producto${count === 1 ? "" : "s"} añadido${count === 1 ? "" : "s"} desde foto`);
            void loadPantry();
          }
        }}
      />

      {/* Quick Tupper / Leftovers Modal */}
      {tupperOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setTupperOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-white dark:bg-[#0f1b33] border border-stone-200/80 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-bold">🍱 Meter tupper en nevera</h3>
              <button
                type="button"
                onClick={() => setTupperOpen(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-stone-100 dark:bg-[#162647] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-stone-500">
              Se guardará en ❄️ Nevera con aviso automático de caducidad en <strong>3 días</strong>.
            </p>
            {recentMealTitles.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {recentMealTitles.map((title) => (
                  <button
                    key={title}
                    type="button"
                    onClick={() => void handleSaveTupper(title)}
                    className="min-h-[44px] px-3.5 rounded-2xl bg-amber-500/15 text-amber-900 dark:text-amber-200 border border-amber-500/30 font-bold text-xs"
                  >
                    + {title}
                  </button>
                ))}
              </div>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSaveTupper(tupperName);
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={tupperName}
                onChange={(e) => setTupperName(e.target.value)}
                placeholder="Ej: Lentejas, Pollo asado..."
                className="flex-1 min-h-[48px] px-4 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 text-sm"
              />
              <button
                type="submit"
                className="min-h-[48px] px-5 rounded-xl btn-primary font-bold text-sm"
              >
                Guardar
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function PantryPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-3xl bg-white border border-stone-200/80 p-10 text-center text-stone-500">
          Cargando despensa...
        </div>
      }
    >
      <PantryContent />
    </Suspense>
  );
}
