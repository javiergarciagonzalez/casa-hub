"use client";

import React, { useEffect, useState } from "react";
import { Loader2, Search } from "lucide-react";

export interface FoodSuggestion {
  name: string;
  brand: string | null;
  image_url: string | null;
  aisle: string;
}

interface Props {
  value: string;
  onChange: (val: string) => void;
  onSelectSuggestion: (item: FoodSuggestion) => void;
  placeholder?: string;
}

export function FoodSearchAutocomplete({
  value,
  onChange,
  onSelectSuggestion,
  placeholder = "Ej: Leche entera, Garbanzos...",
}: Props) {
  const [results, setResults] = useState<FoodSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [showList, setShowList] = useState(false);

  useEffect(() => {
    const q = value.trim();
    if (q.length < 2) {
      setResults([]);
      return;
    }

    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/food/search?q=${encodeURIComponent(q)}`);
        if (res.ok) {
          const data = (await res.json()) as FoodSuggestion[];
          setResults(data);
        }
      } finally {
        setLoading(false);
      }
    }, 320);

    return () => window.clearTimeout(timer);
  }, [value]);

  return (
    <div className="relative">
      <div className="relative flex items-center">
        <Search className="w-4 h-4 text-stone-400 absolute left-3.5 pointer-events-none" />
        <input
          type="text"
          value={value}
          onFocus={() => setShowList(true)}
          onChange={(e) => {
            onChange(e.target.value);
            setShowList(true);
          }}
          placeholder={placeholder}
          className="w-full min-h-[48px] pl-10 pr-10 rounded-xl border border-stone-200/80 bg-stone-100 text-base focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
        />
        {loading && (
          <Loader2 className="w-4 h-4 text-emerald-500 animate-spin absolute right-3.5" />
        )}
      </div>

      {showList && results.length > 0 && (
        <div className="mt-2 max-h-56 overflow-y-auto rounded-2xl border border-stone-200/80 bg-white dark:bg-[#0a1326] shadow-lg divide-y divide-stone-200/50 dark:divide-white/10">
          <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-stone-500">
            Sugerencias con foto (Open Food Facts)
          </div>
          {results.map((item, idx) => (
            <button
              key={`${item.name}-${idx}`}
              type="button"
              onClick={() => {
                onSelectSuggestion(item);
                setShowList(false);
                setResults([]);
              }}
              className="w-full flex items-center gap-3 p-2.5 text-left hover:bg-stone-100 dark:hover:bg-white/10 transition-colors min-h-[52px]"
            >
              {item.image_url ? (
                <img
                  src={item.image_url}
                  alt={item.name}
                  className="w-10 h-10 rounded-lg object-cover bg-white shrink-0 border border-stone-200/60"
                />
              ) : (
                <div className="w-10 h-10 rounded-lg bg-stone-100 dark:bg-white/10 flex items-center justify-center text-xs text-stone-400 shrink-0">
                  🛒
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium truncate">{item.name}</p>
                {item.brand && (
                  <p className="text-xs text-stone-500 truncate">{item.brand}</p>
                )}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
