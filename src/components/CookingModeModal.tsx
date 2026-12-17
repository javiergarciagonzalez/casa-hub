"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  X,
  Minus,
  Plus,
  CheckCircle2,
  Circle,
  Timer,
  ShoppingCart,
  Monitor,
  Share2,
  Check,
  PackageCheck,
  CalendarPlus,
  Volume2,
  PartyPopper,
} from "lucide-react";
import { useTimers } from "@/context/TimerContext";
import type { RecipeDTO } from "@/lib/repos/recipes";
import type { PantryItemDTO } from "@/lib/repos/pantry";
import { shareRecipeUrl } from "@/lib/share-recipe";
import { scaleIngredient } from "@/lib/ingredient-scaler";
import { findMatchingPantryItem } from "@/lib/pantry-quick-add";
import { AddToPantryModal, type PantryQuickDraft } from "@/components/AddToPantryModal";
import { AddRecipeToMealModal } from "@/components/AddRecipeToMealModal";

export function CookingModeModal({
  recipe,
  onClose,
}: {
  recipe: RecipeDTO;
  onClose: () => void;
}) {
  const { addTimer, setDrawerOpen } = useTimers();
  const [mounted, setMounted] = useState(false);
  const [servings, setServings] = useState(recipe.servings || 2);

  useEffect(() => {
    setMounted(true);
  }, []);
  const [checkedIngredients, setCheckedIngredients] = useState<Set<number>>(
    () => new Set()
  );
  const [checkedSteps, setCheckedSteps] = useState<Set<number>>(() => new Set());
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [shoppingSent, setShoppingSent] = useState(false);
  const [copied, setCopied] = useState(false);
  const [pantryItems, setPantryItems] = useState<PantryItemDTO[]>([]);
  const [pantryDraft, setPantryDraft] = useState<PantryQuickDraft | null>(null);
  const [mealModalOpen, setMealModalOpen] = useState(false);
  const [addedToMealMsg, setAddedToMealMsg] = useState(false);
  const [speakingStepIdx, setSpeakingStepIdx] = useState<number | null>(null);
  const [depletedSent, setDepletedSent] = useState<Set<number>>(() => new Set());

  useEffect(() => {
    fetch("/api/pantry", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => setPantryItems(data as PantryItemDTO[]))
      .catch(() => {});
  }, []);

  const handleShare = async () => {
    const result = await shareRecipeUrl({ id: recipe.id, title: recipe.title });
    if (result === "copied") {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  useEffect(() => {
    let sentinel: { release: () => Promise<void> } | null = null;
    const nav = navigator as unknown as {
      wakeLock?: {
        request: (type: "screen") => Promise<{ release: () => Promise<void> }>;
      };
    };

    if (nav?.wakeLock) {
      nav.wakeLock
        .request("screen")
        .then((s) => {
          sentinel = s;
          setWakeLockActive(true);
        })
        .catch(() => {
          setWakeLockActive(false);
        });
    }

    return () => {
      if (sentinel) {
        sentinel.release().catch(() => {});
      }
    };
  }, []);

  const scaleFactor = recipe.servings > 0 ? servings / recipe.servings : 1;

  const toggleIngredient = (idx: number) => {
    setCheckedIngredients((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const toggleStep = (idx: number) => {
    setCheckedSteps((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const handleSendToShopping = async () => {
    for (const ing of recipe.ingredients) {
      const scaled = scaleIngredient(ing, scaleFactor);
      await fetch("/api/shopping", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: scaled.name,
          quantity: scaled.shoppingQty,
          aisle: ing.aisle || "otros",
        }),
      });
    }
    setShoppingSent(true);
    setTimeout(() => setShoppingSent(false), 3000);
  };

  const handleSpeakStep = async (idx: number, text: string) => {
    setSpeakingStepIdx(idx);
    try {
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: `Paso ${idx + 1}. ${text}` }),
      });
      if (res.ok) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        audio.onended = () => {
          URL.revokeObjectURL(url);
          setSpeakingStepIdx(null);
        };
        audio.onerror = () => {
          URL.revokeObjectURL(url);
          setSpeakingStepIdx(null);
        };
        await audio.play();
        return;
      }
    } catch {
      // Fallback to browser SpeechSynthesis
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(`Paso ${idx + 1}. ${text}`);
      utter.lang = "es-ES";
      utter.onend = () => setSpeakingStepIdx(null);
      utter.onerror = () => setSpeakingStepIdx(null);
      window.speechSynthesis.speak(utter);
    } else {
      setSpeakingStepIdx(null);
    }
  };

  const handleDepletedIngredient = async (idx: number, name: string, aisle: string) => {
    if (depletedSent.has(idx)) return;
    setDepletedSent((prev) => new Set(prev).add(idx));
    await fetch("/api/shopping", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        quantity: "1",
        aisle: aisle || "otros",
        notes: `Acabado cocinando ${recipe.title}`,
      }),
    });
  };

  if (!mounted) return null;

  return createPortal(
    <div className="fixed inset-0 z-[75] h-[100dvh] w-screen bg-[#eef3f9] dark:bg-[#060b19] flex flex-col overflow-hidden">
      {/* Top Bar */}
      <header className="h-16 px-4 lg:px-6 bg-white dark:bg-[#0f1b33] border-b border-stone-200/80 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <h2 className="text-lg lg:text-2xl font-bold truncate">{recipe.title}</h2>
          {wakeLockActive && (
            <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
              <Monitor className="w-3.5 h-3.5" />
              Pantalla encendida
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setMealModalOpen(true)}
            className="min-h-[48px] px-4 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-200 border border-amber-500/30 font-semibold text-sm flex items-center gap-2"
            aria-label="Añadir al menú semanal"
          >
            {addedToMealMsg ? (
              <>
                <Check className="w-4 h-4 text-emerald-600" />
                <span className="hidden sm:inline">¡En el menú!</span>
              </>
            ) : (
              <>
                <CalendarPlus className="w-4 h-4" />
                <span className="hidden sm:inline">Añadir al menú</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => void handleShare()}
            className="min-h-[48px] px-4 rounded-xl bg-stone-100 hover:bg-stone-200 font-semibold text-sm flex items-center gap-2"
            aria-label="Compartir receta"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-emerald-600" />
                <span className="hidden sm:inline">¡Copiado!</span>
              </>
            ) : (
              <>
                <Share2 className="w-4 h-4" />
                <span className="hidden sm:inline">Compartir</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] px-4 rounded-xl bg-stone-100 hover:bg-stone-200 font-semibold text-sm flex items-center gap-2"
          >
            <X className="w-5 h-5" />
            Salir
          </button>
        </div>
      </header>

      {/* Main 2-column body */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 lg:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 max-w-[1600px] w-full mx-auto">
        {/* Left: Photo + Ingredients (1/3) */}
        <aside className="lg:col-span-4 rounded-3xl bg-white border border-stone-200/80 p-5 flex flex-col gap-4 h-fit">
          {recipe.image_url && (
            <div className="relative h-44 sm:h-52 w-full rounded-2xl overflow-hidden bg-stone-100 dark:bg-[#0a1326] shrink-0">
              <img
                src={recipe.image_url}
                alt={recipe.title}
                className="w-full h-full object-cover"
              />
            </div>
          )}
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-lg font-bold">Ingredientes</h3>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setServings((s) => Math.max(1, s - 1))}
                className="w-12 h-12 rounded-xl bg-stone-100 flex items-center justify-center"
                aria-label="Menos raciones"
              >
                <Minus className="w-5 h-5" />
              </button>
              <span className="font-bold text-sm num-tabular px-1">
                {servings} rac.
              </span>
              <button
                type="button"
                onClick={() => setServings((s) => s + 1)}
                className="w-12 h-12 rounded-xl bg-stone-100 flex items-center justify-center"
                aria-label="Más raciones"
              >
                <Plus className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="space-y-2">
            {recipe.ingredients.map((ing, idx) => {
              const checked = checkedIngredients.has(idx);
              const scaled = scaleIngredient(ing, scaleFactor);
              const pantryMatch = findMatchingPantryItem(ing.name, pantryItems);
              return (
                <div
                  key={idx}
                  className={`rounded-2xl border flex items-center gap-1.5 pr-1.5 transition-colors ${
                    checked
                      ? "bg-stone-100/60 border-stone-200/50 opacity-60"
                      : "bg-stone-50 dark:bg-[#0a1326] border-stone-200/80"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleIngredient(idx)}
                    className="flex-1 min-w-0 min-h-[48px] px-3.5 py-2.5 flex items-center gap-3 text-left"
                  >
                    {checked ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
                    ) : (
                      <Circle className="w-5 h-5 text-stone-400 shrink-0" />
                    )}
                    <div className="flex-1 min-w-0">
                      <span
                        className={`font-medium text-base block truncate ${
                          checked ? "line-through" : ""
                        }`}
                      >
                        {scaled.name}
                      </span>
                      {pantryMatch && (
                        <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 num-tabular">
                          En despensa: {pantryMatch.quantity} {pantryMatch.unit}
                        </span>
                      )}
                    </div>
                    {scaled.qtyText && (
                      <span className="text-sm font-semibold text-stone-500 num-tabular shrink-0">
                        {scaled.qtyText}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setPantryDraft({
                        name: ing.name,
                        quantity:
                          ing.quantity !== null && ing.quantity !== undefined
                            ? Number((ing.quantity * scaleFactor).toFixed(2))
                            : 1,
                        unit: ing.unit || "ud",
                      })
                    }
                    className={`min-h-[44px] min-w-[44px] px-2.5 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                      pantryMatch
                        ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : "bg-stone-200/70 dark:bg-[#162647] text-stone-600 dark:text-[#9bb3cc] hover:text-emerald-600"
                    }`}
                    title="Marcar cuánto tengo en despensa"
                    aria-label={`Marcar ${ing.name} en despensa`}
                  >
                    <PackageCheck className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => void handleSendToShopping()}
            className="min-h-[52px] w-full rounded-2xl btn-primary font-semibold text-sm flex items-center justify-center gap-2"
          >
            <ShoppingCart className="w-5 h-5" />
            {shoppingSent
              ? "¡Ingredientes añadidos a la compra!"
              : "Enviar ingredientes a la compra"}
          </button>
        </aside>

        {/* Right: Steps (2/3) */}
        <section className="lg:col-span-8 space-y-4">
          <h3 className="text-lg font-bold px-1">Preparación paso a paso</h3>
          {recipe.steps.map((step, idx) => {
            const done = checkedSteps.has(idx);
            return (
              <div
                key={idx}
                className={`rounded-3xl bg-white border border-stone-200/80 p-5 lg:p-6 space-y-4 transition-opacity ${
                  done ? "opacity-55" : ""
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleStep(idx)}
                  className="w-full flex items-start gap-4 text-left"
                >
                  <span
                    className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-base shrink-0 ${
                      done
                        ? "bg-emerald-500 text-white"
                        : "bg-stone-900 text-white dark:bg-[#B6EADA] dark:text-[#060b19]"
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <p
                    className={`text-xl lg:text-2xl leading-relaxed font-medium ${
                      done ? "line-through" : ""
                    }`}
                  >
                    {step.text}
                  </p>
                </button>

                <div className="pl-14 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleSpeakStep(idx, step.text)}
                    className={`min-h-[44px] px-3.5 rounded-2xl border font-semibold text-sm inline-flex items-center gap-2 ${
                      speakingStepIdx === idx
                        ? "bg-sky-600 text-white border-sky-600"
                        : "bg-stone-100 dark:bg-[#162647] border-stone-200/80 text-stone-700 dark:text-slate-200"
                    }`}
                  >
                    <Volume2 className="w-4 h-4" />
                    {speakingStepIdx === idx ? "Leyendo..." : "Leer paso"}
                  </button>
                  {step.timerMinutes && step.timerMinutes > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        addTimer(
                          step.timerMinutes!,
                          `${recipe.title} (Paso ${idx + 1})`
                        );
                        setDrawerOpen(true);
                      }}
                      className="min-h-[48px] px-4 rounded-2xl bg-amber-500/15 text-amber-800 dark:text-amber-200 border border-amber-500/30 font-semibold text-base inline-flex items-center gap-2"
                    >
                      <Timer className="w-5 h-5" />
                      Poner timer {step.timerMinutes} min
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {/* End of cooking quick-restock card */}
          {recipe.ingredients.length > 0 && (
            <div className="rounded-3xl bg-emerald-500/10 border border-emerald-500/30 p-5 space-y-3">
              <div className="flex items-center gap-2.5">
                <PartyPopper className="w-5 h-5 text-emerald-600 dark:text-[#B6EADA]" />
                <h4 className="font-bold text-base">
                  ¡Terminado! ¿Se ha acabado algún ingrediente?
                </h4>
              </div>
              <p className="text-xs text-stone-600 dark:text-[#9bb3cc]">
                Toca los que se hayan gastado para apuntarlos al instante en la lista de la compra:
              </p>
              <div className="flex flex-wrap gap-2">
                {recipe.ingredients.map((ing, idx) => {
                  const sent = depletedSent.has(idx);
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => void handleDepletedIngredient(idx, ing.name, ing.aisle)}
                      className={`min-h-[42px] px-3.5 rounded-2xl border text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-colors ${
                        sent
                          ? "bg-emerald-600 text-white border-emerald-600"
                          : "bg-white dark:bg-[#0f1b33] border-stone-200/80 hover:border-emerald-500"
                      }`}
                    >
                      {sent ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                      <span>{ing.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      </div>

      <AddToPantryModal
        draft={pantryDraft}
        existingItem={
          pantryDraft
            ? findMatchingPantryItem(pantryDraft.name, pantryItems)
            : undefined
        }
        onClose={() => setPantryDraft(null)}
        onSaved={({ item }) => {
          setPantryItems((prev) => {
            const idx = prev.findIndex((p) => p.id === item.id);
            if (idx >= 0) {
              const next = [...prev];
              next[idx] = item;
              return next;
            }
            return [...prev, item];
          });
        }}
      />

      <AddRecipeToMealModal
        open={mealModalOpen}
        recipe={recipe}
        defaultServings={servings}
        onClose={() => setMealModalOpen(false)}
        onAdded={() => {
          setAddedToMealMsg(true);
          setTimeout(() => setAddedToMealMsg(false), 3000);
        }}
      />
    </div>,
    document.body
  );
}
