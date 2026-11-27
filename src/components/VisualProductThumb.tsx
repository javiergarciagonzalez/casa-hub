"use client";

import React, { useState } from "react";
import { resolveFoodVisual } from "@/lib/food-visuals";

interface VisualProductThumbProps {
  name: string;
  aisle?: string | null;
  imageUrl?: string | null;
  size?: "sm" | "md" | "lg";
}

const SIZE_CLASSES: Record<"sm" | "md" | "lg", { box: string; text: string }> = {
  sm: { box: "w-11 h-11 rounded-2xl", text: "text-2xl" },
  md: { box: "w-14 h-14 rounded-2xl", text: "text-3xl" },
  lg: { box: "w-16 h-16 rounded-[20px]", text: "text-4xl" },
};

export function VisualProductThumb({
  name,
  aisle,
  imageUrl,
  size = "md",
}: VisualProductThumbProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const visual = resolveFoodVisual(name, aisle);
  const sz = SIZE_CLASSES[size];

  if (imageUrl && !imgFailed) {
    return (
      <div
        className={`${sz.box} bg-white/95 dark:bg-white/90 border border-stone-200/80 dark:border-white/20 overflow-hidden shrink-0 flex items-center justify-center shadow-sm p-1`}
      >
        <img
          src={imageUrl}
          alt={name}
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-contain rounded-xl"
        />
      </div>
    );
  }

  return (
    <div
      className={`${sz.box} bg-gradient-to-br ${visual.gradient} border shrink-0 flex items-center justify-center shadow-inner select-none`}
      aria-hidden="true"
    >
      <span className={`${sz.text} leading-none drop-shadow-sm`}>{visual.emoji}</span>
    </div>
  );
}
