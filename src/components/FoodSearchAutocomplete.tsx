"use client";

import React, { useEffect, useState } from "react";
import { Loader2, Search } from "lucide-react";
import { VisualProductThumb } from "@/components/VisualProductThumb";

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
  placeholder = "Ej: Leche entera, Tomates, Pan...",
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
    }, 240);

    return () => window.clearTimeout(timer);
  }, [value]);

  return (
    <div className="relative">
      <div className="relative flex items-center">
        <Search className="w-5 h-5 text-stone-400 absolute left-3.5 pointer-events-none" />
        <input
          type="text"
          value={value}
          onFocus={() => setShowList(true)}
          onChange={(e) => {
            onChange(e.target.value);
            setShowList(true);
          }}
          placeholder={placeholder}
          className="w-full min-h-[54px] pl-11 pr-10 rounded-2xl border border-stone-200/80 bg-stone-50 dark:bg-[#0a1326] text-base font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
        />
        {loading && (
          <Loader2 className="w-4 h-4 text-emerald-500 animate-spin absolute right-3.5" />
        )}
      </div>

      {showList && results.length > 0 && (
        <div className="mt-2 max-h-64 overflow-y-auto rounded-2xl border border-stone-200/80 bg-white dark:bg-[#0a1326] shadow-lg divide-y divide-stone-200/50 dark:divide-white/10">
          {results.map((item, idx) => (
            <button
              key={`${item.name}-${idx}`}
              type="button"
              onClick={() => {
                onSelectSuggestion(item);
                setShowList(false);
                setResults([]);
              }}
              className="w-full flex items-center gap-3 p-2.5 text-left hover:bg-stone-100 dark:hover:bg-white/10 transition-colors min-h-[56px]"
            >
              <VisualProductThumb
                name={item.name}
                aisle={item.aisle}
                imageUrl={item.image_url}
                size="sm"
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold">{item.name}</p>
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
