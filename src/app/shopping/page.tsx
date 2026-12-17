"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus,
  CheckCircle2,
  Circle,
  Trash2,
  ChevronDown,
  ChevronUp,
  ShoppingCart,
  FolderOpen,
  AlertCircle,
  PackageCheck,
  Sparkles,
  Store,
  CheckCheck,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { AISLES, guessAisle, type AisleKey } from "@/lib/aisles";
import { FoodSearchAutocomplete } from "@/components/FoodSearchAutocomplete";
import { CarrefourImportButton } from "@/components/CarrefourImportModal";
import { VisualProductThumb } from "@/components/VisualProductThumb";
import { resolveFoodVisual } from "@/lib/food-visuals";
import type { PantryItemDTO } from "@/lib/repos/pantry";
import { findMatchingPantryItem } from "@/lib/pantry-quick-add";
import { AddToPantryModal } from "@/components/AddToPantryModal";
import { OptimizeShoppingModal } from "@/components/OptimizeShoppingModal";
import {
  findEquivalentShoppingIds,
  type OptimizedShoppingItem,
  type OptimizeShoppingResult,
} from "@/lib/shopping-optimizer";

interface ShoppingItemDTO {
  id: number;
  name: string;
  quantity: string;
  aisle: string;
  is_checked: number;
  is_staple: number;
  added_by_member_id?: number | null;
  added_by_member_name?: string | null;
  added_by_member_emoji?: string | null;
  image_url?: string | null;
  notes: string | null;
}

interface FavoriteProductDTO {
  id: number;
  name: string;
  aisle: string;
  image_url: string | null;
  source: string;
  purchase_count: number;
}

export default function ShoppingPage() {
  const { members } = useApp();
  const [items, setItems] = useState<ShoppingItemDTO[]>([]);
  const [favorites, setFavorites] = useState<FavoriteProductDTO[]>([]);
  const [superMode, setSuperMode] = useState(false);
  const [activeMemberId, setActiveMemberId] = useState<number | null>(null);
  const [finishingShop, setFinishingShop] = useState(false);
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [quantity, setQuantity] = useState("1");
  const [aisle, setAisle] = useState<AisleKey>("otros");
  const [manualAisle, setManualAisle] = useState(false);
  const [showCompleted, setShowCompleted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [editingQtyId, setEditingQtyId] = useState<number | null>(null);
  const [editingQtyValue, setEditingQtyValue] = useState("");
  const [pantryItems, setPantryItems] = useState<PantryItemDTO[]>([]);
  const [pantryTargetItem, setPantryTargetItem] = useState<ShoppingItemDTO | null>(null);
  const [pantryToast, setPantryToast] = useState("");
  const [optimizeOpen, setOptimizeOpen] = useState(false);
  const [optimizeLoading, setOptimizeLoading] = useState(false);
  const [optimizeError, setOptimizeError] = useState("");
  const [optimizeResult, setOptimizeResult] =
    useState<OptimizeShoppingResult | null>(null);

  const loadShopping = useCallback(async () => {
    try {
      const [shopRes, favRes, pantryRes] = await Promise.all([
        fetch("/api/shopping", { cache: "no-store" }),
        fetch("/api/favorites", { cache: "no-store" }),
        fetch("/api/pantry", { cache: "no-store" }),
      ]);
      if (shopRes.ok) {
        const data = (await shopRes.json()) as { items: ShoppingItemDTO[] };
        setItems(data.items);
      }
      if (favRes.ok) {
        setFavorites((await favRes.json()) as FavoriteProductDTO[]);
      }
      if (pantryRes.ok) {
        setPantryItems((await pantryRes.json()) as PantryItemDTO[]);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setSuperMode(true);
    }
  }, []);

  useEffect(() => {
    if (!superMode) return;
    let sentinel: { release: () => Promise<void> } | null = null;
    const nav = navigator as unknown as {
      wakeLock?: { request: (type: "screen") => Promise<{ release: () => Promise<void> }> };
    };
    nav?.wakeLock?.request("screen").then((s) => {
      sentinel = s;
    }).catch(() => {});
    return () => {
      sentinel?.release().catch(() => {});
    };
  }, [superMode]);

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
      added_by_member_id: activeMemberId,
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

  const handleAddFavoriteToList = async (fav: FavoriteProductDTO) => {
    await fetch("/api/shopping", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: fav.name,
        quantity: "1",
        aisle: fav.aisle,
        added_by_member_id: activeMemberId,
        image_url: fav.image_url,
      }),
    });
    void loadShopping();
  };

  const handleFinishShopping = async () => {
    if (completedItems.length === 0 || finishingShop) return;
    setFinishingShop(true);
    try {
      const freshAisles = new Set(["fruta_verdura", "carne_pescado", "lacteos", "congelados"]);
      let savedPantry = 0;
      for (const item of completedItems) {
        if (freshAisles.has(item.aisle)) {
          const loc = item.aisle === "congelados" ? "freezer" : "fridge";
          await fetch("/api/pantry", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name: item.name,
              location: loc,
              quantity: 1,
              unit: "ud",
              aisle: item.aisle,
              image_url: item.image_url,
            }),
          });
          savedPantry++;
        }
      }
      await fetch("/api/shopping/clear-checked", { method: "POST" });
      await loadShopping();
      setPantryToast(
        savedPantry > 0
          ? `Compra cerrada: ${savedPantry} frescos guardados en Nevera/Congelador y lista limpia`
          : "Compra cerrada y productos tachados limpiados"
      );
      setTimeout(() => setPantryToast(""), 4000);
    } finally {
      setFinishingShop(false);
    }
  };

  const handleRecategorizeFavorite = async (favId: number, newAisle: string) => {
    setFavorites((prev) =>
      prev.map((f) => (f.id === favId ? { ...f, aisle: newAisle } : f))
    );
    await fetch("/api/favorites", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: favId, aisle: newAisle }),
    });
  };

  const handleDeleteFavorite = async (favId: number) => {
    setFavorites((prev) => prev.filter((f) => f.id !== favId));
    await fetch(`/api/favorites?id=${favId}`, { method: "DELETE" });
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

  const handleDelete = async (id: number) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
    await fetch(`/api/shopping/${id}`, { method: "DELETE" });
    void loadShopping();
  };

  const handleSaveQuantity = async (id: number) => {
    const clean = editingQtyValue.trim() || "1";
    setEditingQtyId(null);
    setItems((prev) =>
      prev.map((i) => (i.id === id ? { ...i, quantity: clean } : i))
    );
    await fetch(`/api/shopping/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ quantity: clean }),
    });
    void loadShopping();
  };

  const handleOpenOptimize = async () => {
    setOptimizeOpen(true);
    setOptimizeLoading(true);
    setOptimizeError("");
    setOptimizeResult(null);
    try {
      const res = await fetch("/api/shopping/optimize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "preview" }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "No se pudo analizar la lista");
      }
      setOptimizeResult(data as OptimizeShoppingResult);
    } catch (err) {
      setOptimizeError(
        err instanceof Error ? err.message : "Error al analizar la lista"
      );
    } finally {
      setOptimizeLoading(false);
    }
  };

  const handleApplyOptimized = async (optimizedItems: OptimizedShoppingItem[]) => {
    const res = await fetch("/api/shopping/optimize", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "apply", items: optimizedItems }),
    });
    if (res.ok) {
      await loadShopping();
      setPantryToast(
        `Lista actualizada con ${optimizedItems.length} productos optimizados`
      );
      setTimeout(() => setPantryToast(""), 3500);
    }
  };

  const pendingItems = useMemo(
    () => items.filter((i) => i.is_checked === 0),
    [items]
  );
  const completedItems = useMemo(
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

  const favoriteCategories = useMemo(() => {
    const knownKeys = new Set(AISLES.map((a) => a.key));
    const groups: Array<{
      key: AisleKey;
      label: string;
      emoji: string;
      items: FavoriteProductDTO[];
    }> = [];

    for (const def of AISLES) {
      const catItems = favorites.filter((f) =>
        def.key === "otros"
          ? f.aisle === "otros" || !knownKeys.has(f.aisle as AisleKey)
          : f.aisle === def.key
      );
      if (catItems.length > 0) {
        const visual = resolveFoodVisual("", def.key);
        groups.push({
          key: def.key,
          label: def.key === "otros" ? "Sin categorizar / Otros" : def.label,
          emoji: visual.emoji,
          items: catItems,
        });
      }
    }
    return groups;
  }, [favorites]);

  const uncategorizedCount = useMemo(
    () => favorites.filter((f) => f.aisle === "otros").length,
    [favorites]
  );

  const topQuickFavorites = useMemo(() => {
    const pendingNames = new Set(pendingItems.map((p) => p.name.toLowerCase()));
    return [...favorites]
      .sort((a, b) => b.purchase_count - a.purchase_count)
      .filter((f) => !pendingNames.has(f.name.toLowerCase()))
      .slice(0, 10);
  }, [favorites, pendingItems]);

  return (
    <div className="space-y-5">
      {/* Top Bar: Super Mode Toggle + Member Attribution */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          <span className="text-xs font-bold text-stone-500 mr-1">Apunta:</span>
          <button
            type="button"
            onClick={() => setActiveMemberId(null)}
            className={`min-h-[38px] px-3 rounded-xl border text-xs font-bold shrink-0 ${
              activeMemberId === null
                ? "bg-stone-900 text-white border-stone-900 dark:bg-[#B6EADA] dark:text-[#060b19]"
                : "bg-white border-stone-200/80 text-stone-600"
            }`}
          >
            🏠 Casa
          </button>
          {members.filter((m) => m.is_pet === 0).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setActiveMemberId(m.id)}
              className={`min-h-[38px] px-3 rounded-xl border text-xs font-bold shrink-0 flex items-center gap-1 ${
                activeMemberId === m.id
                  ? "bg-stone-900 text-white border-stone-900 dark:bg-[#B6EADA] dark:text-[#060b19]"
                  : "bg-white border-stone-200/80 text-stone-600"
              }`}
            >
              <span>{m.avatar_emoji}</span>
              <span>{m.name}</span>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setSuperMode((v) => !v)}
          className={`min-h-[44px] px-4 rounded-2xl border font-bold text-sm flex items-center gap-2 transition-colors ${
            superMode
              ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
              : "bg-white border-stone-200/80 text-stone-700"
          }`}
        >
          <Store className="w-4 h-4" />
          <span>{superMode ? "Modo Súper activo" : "Modo Súper"}</span>
        </button>
      </div>

      {/* Quick Add Bar (hidden in Super Mode to keep supermarket view ultra-clean) */}
      {!superMode && (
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
            list="shopping-qty-presets"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            placeholder="Cant. / Peso"
            className="w-28 min-h-[54px] px-3 rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 text-sm font-semibold text-center"
            aria-label="Cantidad o peso"
          />
          <datalist id="shopping-qty-presets">
            <option value="1" />
            <option value="2" />
            <option value="3" />
            <option value="250 g" />
            <option value="500 g" />
            <option value="1 kg" />
            <option value="1 L" />
            <option value="2 L" />
            <option value="1 pack" />
          </datalist>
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
          <CarrefourImportButton onImportedFavorites={() => void loadShopping()} />
          {pendingItems.length >= 2 && (
            <button
              type="button"
              onClick={() => void handleOpenOptimize()}
              className="min-h-[54px] px-4 rounded-2xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-200 border border-amber-500/30 font-bold text-sm flex items-center gap-2 shrink-0"
              title="Unificar repetidos y preparar lista para el súper"
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>Optimizar lista</span>
            </button>
          )}
        </div>
      </form>
      )}

      {/* Top Frequent Products 1-Tap Strip */}
      {!superMode && topQuickFavorites.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          <span className="text-xs font-bold uppercase tracking-wider text-stone-500 shrink-0">
            Habituales:
          </span>
          {topQuickFavorites.map((fav) => (
            <button
              key={fav.id}
              type="button"
              onClick={() => void handleAddFavoriteToList(fav)}
              className="min-h-[44px] px-3.5 rounded-2xl bg-white border border-stone-200/80 hover:bg-emerald-500/10 text-xs sm:text-sm font-bold flex items-center gap-1.5 shrink-0 shadow-sm"
            >
              <Plus className="w-3.5 h-3.5 text-emerald-600" />
              <span>{fav.name}</span>
            </button>
          ))}
        </div>
      )}

      {/* Carrefour & Saved Products Organized by Expandable Categories */}
      {!superMode && favoriteCategories.length > 0 && (
        <section className="rounded-[28px] bg-white border border-stone-200/80 shadow-sm p-4 lg:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2">
              <FolderOpen className="w-4 h-4 text-sky-500" />
              <h2 className="text-sm font-bold uppercase tracking-wider text-stone-500">
                Catálogo Carrefour por Categorías ({favorites.length})
              </h2>
            </div>
            {uncategorizedCount > 0 && (
              <button
                type="button"
                onClick={() => setExpandedCategory("otros")}
                className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-200"
              >
                <AlertCircle className="w-3.5 h-3.5" />
                {uncategorizedCount} sin categorizar (toca para asignar)
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {favoriteCategories.map((cat) => {
              const isOpen = expandedCategory === cat.key;
              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => setExpandedCategory(isOpen ? null : cat.key)}
                  className={`min-h-[52px] px-4 rounded-2xl border text-sm font-bold flex items-center gap-2 transition-all ${
                    isOpen
                      ? "bg-stone-900 text-white border-stone-900 dark:bg-[#B6EADA] dark:text-[#060b19]"
                      : "bg-stone-50 dark:bg-[#0a1326] border-stone-200/80 hover:bg-stone-100"
                  }`}
                >
                  <span className="text-xl leading-none">{cat.emoji}</span>
                  <span>{cat.label}</span>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-black/10 dark:bg-white/15 num-tabular">
                    {cat.items.length}
                  </span>
                  {isOpen ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Expanded Category Grid: Full Product Name + Photo + 1-Tap Add + Recategorize */}
          {expandedCategory && (
            <div className="pt-3 border-t border-stone-200/80 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {(
                favoriteCategories.find((c) => c.key === expandedCategory)?.items ?? []
              ).map((fav) => (
                <div
                  key={fav.id}
                  className="rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 p-3 flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start gap-3">
                    <VisualProductThumb
                      name={fav.name}
                      aisle={fav.aisle}
                      imageUrl={fav.image_url}
                      size="md"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-sm lg:text-base leading-snug whitespace-normal break-words">
                        {fav.name}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleAddFavoriteToList(fav)}
                      className="min-h-[48px] min-w-[48px] rounded-xl btn-primary flex items-center justify-center shrink-0"
                      aria-label={`Añadir ${fav.name}`}
                      title="Añadir a la lista"
                    >
                      <Plus className="w-5 h-5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-stone-200/60 dark:border-white/10">
                    <select
                      value={fav.aisle}
                      onChange={(e) =>
                        void handleRecategorizeFavorite(fav.id, e.target.value)
                      }
                      className="flex-1 min-h-[40px] px-2.5 rounded-xl bg-white dark:bg-[#162647] border border-stone-200/80 text-xs font-semibold"
                      aria-label={`Categoría de ${fav.name}`}
                    >
                      {AISLES.map((a) => (
                        <option key={a.key} value={a.key}>
                          {a.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => void handleDeleteFavorite(fav.id)}
                      className="min-h-[40px] min-w-[40px] rounded-xl text-stone-400 hover:text-rose-600 flex items-center justify-center"
                      aria-label={`Eliminar ${fav.name} del catálogo`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Pending List grouped by aisle */}
      {loading ? (
        <div className="rounded-3xl bg-white border border-stone-200/80 p-8 text-center text-stone-500">
          Cargando lista de la compra...
        </div>
      ) : groupedByAisle.length === 0 ? (
        <div className="rounded-3xl bg-white border border-stone-200/80 p-10 text-center space-y-2">
          <ShoppingCart className="w-12 h-12 mx-auto text-stone-400" />
          <p className="text-xl font-bold">Lista de la compra vacía</p>
          <p className="text-sm text-stone-500">
            Busca arriba, despliega una categoría de Carrefour o di “Oye Siri, apunta…”.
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
                      className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2 rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 p-2 sm:p-0 sm:pr-2"
                    >
                      <button
                        type="button"
                        onClick={() => void handleToggleChecked(item)}
                        className="flex-1 min-h-[54px] sm:min-h-[72px] px-1.5 sm:px-3 py-1 sm:py-2 flex items-center gap-3 text-left min-w-0"
                      >
                        <Circle className="w-6 h-6 sm:w-7 sm:h-7 text-stone-400 shrink-0" />
                        <VisualProductThumb
                          name={item.name}
                          aisle={item.aisle}
                          imageUrl={item.image_url}
                          size="sm"
                        />
                        <div className="flex-1 min-w-0">
                          <span className="font-bold text-base lg:text-lg leading-snug block whitespace-normal">
                            {item.name}
                          </span>
                          {(item.added_by_member_name || item.notes) && (
                            <span className="text-[11px] font-semibold text-stone-500 block truncate mt-0.5">
                              {item.added_by_member_emoji ? `${item.added_by_member_emoji} ${item.added_by_member_name}` : ""}
                              {item.added_by_member_name && item.notes ? " · " : ""}
                              {item.notes || ""}
                            </span>
                          )}
                        </div>
                      </button>

                      {!superMode && (
                      <div className="flex items-center justify-end gap-2 pl-9 sm:pl-0 pt-1.5 sm:pt-0 border-t border-stone-200/60 dark:border-white/10 sm:border-t-0 shrink-0">
                        {editingQtyId === item.id ? (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              void handleSaveQuantity(item.id);
                            }}
                            className="flex items-center gap-1 shrink-0"
                          >
                            <input
                              type="text"
                              autoFocus
                              list="shopping-qty-presets"
                              value={editingQtyValue}
                              onChange={(e) => setEditingQtyValue(e.target.value)}
                              onBlur={() => void handleSaveQuantity(item.id)}
                              className="w-24 min-h-[44px] px-2.5 rounded-xl bg-white dark:bg-[#162647] border border-emerald-500 text-sm font-bold text-center num-tabular"
                              aria-label={`Editar cantidad de ${item.name}`}
                            />
                          </form>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingQtyId(item.id);
                              setEditingQtyValue(item.quantity);
                            }}
                            className="min-h-[44px] px-3 rounded-xl bg-white dark:bg-[#162647] border border-stone-200/80 text-xs font-extrabold num-tabular shrink-0 hover:border-emerald-500/60"
                            title="Toca para editar cantidad o peso"
                          >
                            {item.quantity}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => setPantryTargetItem(item)}
                          className="min-h-[44px] sm:min-h-[48px] px-3 sm:px-2.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5 text-xs font-bold shrink-0"
                          title="Ya lo tengo en la despensa"
                          aria-label={`Marcar ${item.name} en despensa`}
                        >
                          <PackageCheck className="w-4 h-4 shrink-0" />
                          <span>En despensa</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => void handleDelete(item.id)}
                          className="min-h-[44px] min-w-[44px] sm:min-h-[48px] sm:min-w-[48px] rounded-xl flex items-center justify-center text-stone-400 hover:text-rose-600 shrink-0"
                          aria-label={`Eliminar ${item.name}`}
                        >
                          <Trash2 className="w-5 h-5" />
                        </button>
                      </div>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Collapsed "Completados" Section (expand to view & uncheck) */}
      {completedItems.length > 0 && (
        <section className="rounded-[28px] bg-white border border-stone-200/80 shadow-sm p-4 lg:p-5 space-y-3">
          {superMode && (
            <button
              type="button"
              disabled={finishingShop}
              onClick={() => void handleFinishShopping()}
              className="w-full min-h-[56px] px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-base flex items-center justify-center gap-2 shadow-md"
            >
              <CheckCheck className="w-5 h-5" />
              <span>
                {finishingShop
                  ? "Guardando frescos..."
                  : `Fin de compra (${completedItems.length}): guardar frescos en Nevera y limpiar`}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowCompleted((v) => !v)}
            className="w-full min-h-[48px] px-2 flex items-center justify-between font-bold text-base"
          >
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-500" />
              <span>Completados ({completedItems.length})</span>
            </span>
            {showCompleted ? (
              <ChevronUp className="w-5 h-5 text-stone-500" />
            ) : (
              <ChevronDown className="w-5 h-5 text-stone-500" />
            )}
          </button>

          {showCompleted && (
            <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {completedItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center gap-2 rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 pr-2 opacity-80"
                >
                  <button
                    type="button"
                    onClick={() => void handleToggleChecked(item)}
                    className="flex-1 min-h-[60px] px-3.5 py-2 flex items-center gap-3 text-left"
                    title="Toca para descompletar y volver a la lista"
                  >
                    <CheckCircle2 className="w-6 h-6 text-emerald-500 shrink-0" />
                    <VisualProductThumb
                      name={item.name}
                      aisle={item.aisle}
                      imageUrl={item.image_url}
                      size="sm"
                    />
                    <span className="font-semibold text-base line-through flex-1 whitespace-normal break-words">
                      {item.name}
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
      {pantryToast && (
        <div className="fixed bottom-20 lg:bottom-6 right-4 sm:right-6 z-40 rounded-2xl bg-emerald-600 text-white px-4 py-3 font-semibold text-sm shadow-lg">
          {pantryToast}
        </div>
      )}

      <AddToPantryModal
        draft={
          pantryTargetItem
            ? {
                name: pantryTargetItem.name,
                quantity: pantryTargetItem.quantity,
                aisle: pantryTargetItem.aisle,
                image_url: pantryTargetItem.image_url,
              }
            : null
        }
        existingItem={
          pantryTargetItem
            ? findMatchingPantryItem(pantryTargetItem.name, pantryItems)
            : undefined
        }
        showMarkShoppingChecked
        onClose={() => setPantryTargetItem(null)}
        onSaved={async ({ item, markShoppingChecked }) => {
          setPantryItems((prev) => {
            const idx = prev.findIndex((p) => p.id === item.id);
            if (idx >= 0) {
              const next = [...prev];
              next[idx] = item;
              return next;
            }
            return [...prev, item];
          });
          let markedCount = 0;
          if (markShoppingChecked && pantryTargetItem) {
            const equivalentIds = findEquivalentShoppingIds(
              pantryTargetItem.name,
              pendingItems
            );
            const idsToCheck =
              equivalentIds.length > 0 ? equivalentIds : [pantryTargetItem.id];
            markedCount = idsToCheck.length;

            const idSet = new Set(idsToCheck);
            setItems((prev) =>
              prev.map((i) => (idSet.has(i.id) ? { ...i, is_checked: 1 } : i))
            );
            await Promise.all(
              idsToCheck.map((id) =>
                fetch(`/api/shopping/${id}`, {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ is_checked: 1 }),
                })
              )
            );
          }
          const extraMsg =
            markedCount > 1 ? ` · ${markedCount} repetidos marcados` : "";
          setPantryToast(
            `${item.name} (${item.quantity} ${item.unit}) guardado en despensa${extraMsg}`
          );
          setTimeout(() => setPantryToast(""), 3500);
        }}
      />

      <OptimizeShoppingModal
        open={optimizeOpen}
        loading={optimizeLoading}
        error={optimizeError}
        result={optimizeResult}
        onClose={() => setOptimizeOpen(false)}
        onApply={handleApplyOptimized}
      />
    </div>
  );
}
