"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CalendarPlus,
  ChefHat,
  Check,
  CheckCircle2,
  Circle,
  Clock,
  ExternalLink,
  Minus,
  PackageCheck,
  Plus,
  Share2,
  ShoppingCart,
  Timer,
  Users,
} from "lucide-react";
import { useTimers } from "@/context/TimerContext";
import type { RecipeDTO } from "@/lib/repos/recipes";
import type { PantryItemDTO } from "@/lib/repos/pantry";
import { shareRecipeUrl } from "@/lib/share-recipe";
import { scaleIngredient } from "@/lib/ingredient-scaler";
import { CookingModeModal } from "@/components/CookingModeModal";
import { findMatchingPantryItem } from "@/lib/pantry-quick-add";
import { AddToPantryModal, type PantryQuickDraft } from "@/components/AddToPantryModal";
import { AddRecipeToMealModal } from "@/components/AddRecipeToMealModal";

export function ShareableRecipeView({ recipe }: { recipe: RecipeDTO }) {
  const { addTimer, setDrawerOpen } = useTimers();
  const [servings, setServings] = useState(recipe.servings || 2);
  const [checkedIngredients, setCheckedIngredients] = useState<Set<number>>(
    () => new Set()
  );
  const [checkedSteps, setCheckedSteps] = useState<Set<number>>(() => new Set());
  const [shoppingSent, setShoppingSent] = useState(false);
  const [copied, setCopied] = useState(false);
  const [cookingOpen, setCookingOpen] = useState(false);
  const [pantryItems, setPantryItems] = useState<PantryItemDTO[]>([]);
  const [pantryDraft, setPantryDraft] = useState<PantryQuickDraft | null>(null);
  const [mealModalOpen, setMealModalOpen] = useState(false);
  const [addedToMealMsg, setAddedToMealMsg] = useState(false);

  useEffect(() => {
    fetch("/api/pantry", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => setPantryItems(data as PantryItemDTO[]))
      .catch(() => {});
  }, []);

  const scaleFactor = recipe.servings > 0 ? servings / recipe.servings : 1;
  const totalMinutes = (recipe.prep_minutes || 0) + (recipe.cook_minutes || 0);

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

  const handleShare = async () => {
    const result = await shareRecipeUrl({ id: recipe.id, title: recipe.title });
    if (result === "copied") {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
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

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/recipes"
          className="min-h-[48px] px-4 rounded-2xl bg-white border border-stone-200/80 font-semibold text-sm inline-flex items-center gap-2 hover:bg-stone-50"
        >
          <ArrowLeft className="w-4 h-4" />
          Volver al recetario
        </Link>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMealModalOpen(true)}
            className="min-h-[48px] px-4 rounded-2xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-200 border border-amber-500/30 font-semibold text-sm inline-flex items-center gap-2"
          >
            {addedToMealMsg ? (
              <>
                <Check className="w-4 h-4 text-emerald-600" />
                ¡En el menú!
              </>
            ) : (
              <>
                <CalendarPlus className="w-4 h-4" />
                Añadir al menú
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => void handleShare()}
            className="min-h-[48px] px-4 rounded-2xl bg-white border border-stone-200/80 font-semibold text-sm inline-flex items-center gap-2 hover:bg-stone-50"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-emerald-600" />
                ¡Enlace copiado!
              </>
            ) : (
              <>
                <Share2 className="w-4 h-4" />
                Compartir
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setCookingOpen(true)}
            className="min-h-[48px] px-5 rounded-2xl btn-primary font-bold text-sm inline-flex items-center gap-2"
          >
            <ChefHat className="w-5 h-5" />
            Modo Cocina
          </button>
        </div>
      </div>

      {/* Hero Card */}
      <article className="rounded-[28px] bg-white border border-stone-200/80 shadow-sm overflow-hidden">
        {recipe.image_url && (
          <div className="relative h-56 sm:h-72 w-full bg-stone-100">
            <img
              src={recipe.image_url}
              alt={recipe.title}
              className="w-full h-full object-cover"
            />
          </div>
        )}

        <div className="p-5 sm:p-7 space-y-4">
          <div className="space-y-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold leading-tight">
              {recipe.title}
            </h1>
            {recipe.description && (
              <p className="text-base text-stone-600 dark:text-slate-300 leading-relaxed">
                {recipe.description}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-sm font-semibold">
            {totalMinutes > 0 && (
              <span className="px-3 py-1.5 rounded-full bg-stone-100 dark:bg-[#162647] inline-flex items-center gap-1.5 num-tabular">
                <Clock className="w-4 h-4" />
                {totalMinutes} min
              </span>
            )}
            <span className="px-3 py-1.5 rounded-full bg-stone-100 dark:bg-[#162647] inline-flex items-center gap-1.5 num-tabular">
              <Users className="w-4 h-4" />
              {servings} raciones
            </span>
            {recipe.tags.map((tag) => (
              <span
                key={tag}
                className="px-3 py-1.5 rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-200 text-xs font-bold"
              >
                {tag}
              </span>
            ))}
            {recipe.source_url && (
              <a
                href={recipe.source_url}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-full bg-stone-100 dark:bg-[#162647] text-stone-600 dark:text-slate-300 text-xs font-semibold inline-flex items-center gap-1.5 hover:underline"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Fuente original
              </a>
            )}
          </div>
        </div>
      </article>

      {/* Ingredients + Steps */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <aside className="lg:col-span-5 rounded-3xl bg-white border border-stone-200/80 p-5 flex flex-col gap-4 h-fit">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold">Ingredientes</h2>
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

        <section className="lg:col-span-7 space-y-4">
          <h2 className="text-lg font-bold px-1">Preparación paso a paso</h2>
          {recipe.steps.map((step, idx) => {
            const done = checkedSteps.has(idx);
            return (
              <div
                key={idx}
                className={`rounded-3xl bg-white border border-stone-200/80 p-5 space-y-4 transition-opacity ${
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
                    className={`text-lg sm:text-xl leading-relaxed font-medium ${
                      done ? "line-through" : ""
                    }`}
                  >
                    {step.text}
                  </p>
                </button>

                {step.timerMinutes && step.timerMinutes > 0 && (
                  <div className="pl-14">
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
                  </div>
                )}
              </div>
            );
          })}
        </section>
      </div>

      {cookingOpen && (
        <CookingModeModal
          recipe={recipe}
          onClose={() => setCookingOpen(false)}
        />
      )}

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
    </div>
  );
}
