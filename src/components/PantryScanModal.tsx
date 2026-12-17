"use client";

import React, { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { Camera, Upload, Loader2, Check, X, Sparkles, QrCode } from "lucide-react";

type ScanHint = "fridge" | "freezer" | "pantry" | "receipt";
type PantryLocation = "fridge" | "freezer" | "pantry";
type PantryUnit = "ud" | "g" | "kg" | "L" | "pack";

interface ScannedItem {
  selected: boolean;
  name: string;
  quantity: number;
  unit: PantryUnit;
  location: PantryLocation;
  aisle?: string;
  notes?: string;
}

interface PantryScanModalProps {
  open: boolean;
  onClose: () => void;
  onAdded: (count: number) => void;
}

const VALID_UNITS: PantryUnit[] = ["ud", "g", "kg", "L", "pack"];
const VALID_LOCATIONS: PantryLocation[] = ["fridge", "freezer", "pantry"];

/** Resize and compress image client-side so uploads and vision inference stay fast. */
async function compressImageToBase64(file: File, maxDim = 1600): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("No se pudo leer la imagen"));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Formato de imagen no compatible"));
    el.src = dataUrl;
  });

  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return dataUrl;
  ctx.drawImage(img, 0, 0, width, height);
  return canvas.toDataURL("image/jpeg", 0.82);
}

export function PantryScanModal({ open, onClose, onAdded }: PantryScanModalProps) {
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [hint, setHint] = useState<ScanHint>("fridge");
  const [description, setDescription] = useState("");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [summary, setSummary] = useState("");
  const [items, setItems] = useState<ScannedItem[]>([]);
  const [mobileQrSvg, setMobileQrSvg] = useState("");

  useEffect(() => {
    if (!open || typeof window === "undefined") return;
    const mobileUrl = `${window.location.origin}/pantry?scan=1`;
    QRCode.toString(mobileUrl, {
      type: "svg",
      margin: 1,
      width: 120,
      color: { dark: "#0f1b33", light: "#ffffff" },
    })
      .then((svg) => setMobileQrSvg(svg))
      .catch(() => setMobileQrSvg(""));
  }, [open]);

  if (!open) return null;

  const resetState = () => {
    setPreviewUrl(null);
    setScanning(false);
    setSaving(false);
    setError("");
    setSummary("");
    setItems([]);
  };

  const handleClose = () => {
    if (scanning || saving) return;
    resetState();
    onClose();
  };

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setError("");
    setSummary("");
    setItems([]);
    setScanning(true);

    try {
      const compressed = await compressImageToBase64(file);
      setPreviewUrl(compressed);

      const res = await fetch("/api/pantry/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: compressed,
          mimeType: "image/jpeg",
          locationHint: hint,
          description: description.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Error analizando la foto");
      }

      const rawItems = Array.isArray(data?.items) ? data.items : [];
      const mapped: ScannedItem[] = rawItems.map((it: Record<string, unknown>) => ({
        selected: true,
        name: String(it.name || "").trim(),
        quantity: typeof it.quantity === "number" && it.quantity > 0 ? it.quantity : 1,
        unit: VALID_UNITS.includes(it.unit as PantryUnit) ? (it.unit as PantryUnit) : "ud",
        location: VALID_LOCATIONS.includes(it.location as PantryLocation)
          ? (it.location as PantryLocation)
          : hint === "receipt"
            ? "pantry"
            : hint,
        aisle: typeof it.aisle === "string" ? it.aisle : undefined,
        notes: typeof it.notes === "string" ? it.notes : undefined,
      })).filter((it: ScannedItem) => it.name.length > 0);

      setItems(mapped);
      setSummary(typeof data?.summary === "string" ? data.summary : "");
      if (mapped.length === 0) {
        setError("No se han detectado productos claros en la foto. Prueba con otra toma.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error analizando la foto");
    } finally {
      setScanning(false);
    }
  };

  const handleConfirm = async () => {
    const selected = items.filter((i) => i.selected && i.name.trim());
    if (selected.length === 0) return;

    setSaving(true);
    setError("");
    try {
      let savedCount = 0;
      for (const item of selected) {
        const res = await fetch("/api/pantry", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: item.name.trim(),
            location: item.location,
            quantity: item.quantity,
            unit: item.unit,
            aisle: item.aisle,
            notes: item.notes || null,
          }),
        });
        if (res.ok) savedCount += 1;
      }
      resetState();
      onAdded(savedCount);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error guardando productos");
    } finally {
      setSaving(false);
    }
  };

  const selectedCount = items.filter((i) => i.selected && i.name.trim()).length;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
      onClick={handleClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white dark:bg-[#0f1b33] border border-stone-200/80 dark:border-slate-700/60 p-6 space-y-4 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-emerald-600 dark:text-[#B6EADA]" />
            <h3 className="text-xl font-bold">Escanear foto con IA</h3>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={scanning || saving}
            className="min-h-[44px] min-w-[44px] rounded-xl bg-stone-100 dark:bg-[#162647] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Zone / Mode selector */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {(
            [
              { k: "fridge", l: "❄️ Nevera" },
              { k: "freezer", l: "🧊 Congelador" },
              { k: "pantry", l: "🥫 Despensa" },
              { k: "receipt", l: "🧾 Ticket" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.k}
              type="button"
              disabled={scanning}
              onClick={() => setHint(opt.k)}
              className={`min-h-[46px] rounded-xl border text-xs font-semibold transition-colors ${
                hint === opt.k
                  ? "bg-stone-900 text-white border-stone-900 dark:bg-[#B6EADA] dark:text-[#060b19]"
                  : "bg-stone-50 dark:bg-[#0a1326] border-stone-200/80 dark:border-slate-700"
              }`}
            >
              {opt.l}
            </button>
          ))}
        </div>

        <input
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          disabled={scanning}
          placeholder="Nota opcional (ej: solo la balda de arriba, los yogures son de fresa...)"
          className="w-full min-h-[44px] px-3.5 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 dark:border-slate-700 text-sm"
        />

        {/* Hidden file inputs */}
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            void handleFileSelected(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            void handleFileSelected(e.target.files?.[0]);
            e.target.value = "";
          }}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            disabled={scanning || saving}
            onClick={() => cameraInputRef.current?.click()}
            className="min-h-[52px] px-4 rounded-2xl btn-primary font-bold text-sm flex items-center justify-center gap-2"
          >
            <Camera className="w-5 h-5" />
            Hacer foto
          </button>
          <button
            type="button"
            disabled={scanning || saving}
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[52px] px-4 rounded-2xl border border-stone-200/80 dark:border-slate-700 bg-stone-50 dark:bg-[#162647] font-bold text-sm flex items-center justify-center gap-2"
          >
            <Upload className="w-5 h-5" />
            Subir imagen
          </button>
        </div>

        {mobileQrSvg && !previewUrl && (
          <div className="hidden md:flex rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 dark:border-slate-700 p-3 items-center gap-3.5">
            <div
              className="w-20 h-20 rounded-xl bg-white p-1 border border-stone-200 shrink-0 flex items-center justify-center [&>svg]:w-full [&>svg]:h-full"
              dangerouslySetInnerHTML={{ __html: mobileQrSvg }}
            />
            <div className="space-y-0.5 text-xs">
              <p className="font-bold text-sm flex items-center gap-1.5">
                <QrCode className="w-4 h-4 text-emerald-500" />
                ¿iPad en la pared? Escanea con tu móvil
              </p>
              <p className="text-stone-500 dark:text-slate-400">
                Abre este escáner en tu teléfono para fotografiar la nevera o el ticket del súper y se guardará directo en CasaHub.
              </p>
            </div>
          </div>
        )}

        {previewUrl && (
          <div className="relative rounded-2xl overflow-hidden border border-stone-200/80 dark:border-slate-700 max-h-48 bg-stone-100 dark:bg-[#060b19] flex items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={previewUrl} alt="Vista previa" className="max-h-48 object-contain" />
            {scanning && (
              <div className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center text-white gap-2">
                <Loader2 className="w-7 h-7 animate-spin" />
                <span className="text-sm font-semibold">Analizando productos con AGY...</span>
              </div>
            )}
          </div>
        )}

        {error && (
          <div className="rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 px-4 py-3 text-sm font-semibold">
            {error}
          </div>
        )}

        {summary && !scanning && (
          <p className="text-xs text-stone-500 dark:text-slate-400">{summary}</p>
        )}

        {items.length > 0 && (
          <div className="space-y-2.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-stone-500">
              Revisa los productos detectados ({selectedCount} seleccionados)
            </div>
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {items.map((item, idx) => (
                <div
                  key={idx}
                  className={`rounded-2xl border p-3 flex flex-wrap items-center gap-2 transition-opacity ${
                    item.selected
                      ? "bg-stone-50 dark:bg-[#0a1326] border-stone-200/80 dark:border-slate-700"
                      : "opacity-50 bg-stone-50/50 dark:bg-[#0a1326]/50 border-stone-200/40"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() =>
                      setItems((prev) =>
                        prev.map((p, i) => (i === idx ? { ...p, selected: !p.selected } : p))
                      )
                    }
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border ${
                      item.selected
                        ? "bg-emerald-600 text-white border-emerald-600"
                        : "bg-white dark:bg-[#162647] border-stone-300 dark:border-slate-600"
                    }`}
                    aria-label="Seleccionar producto"
                  >
                    {item.selected && <Check className="w-4 h-4" />}
                  </button>

                  <input
                    type="text"
                    value={item.name}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((p, i) => (i === idx ? { ...p, name: e.target.value } : p))
                      )
                    }
                    className="flex-1 min-w-[140px] min-h-[38px] px-2.5 rounded-xl bg-white dark:bg-[#162647] border border-stone-200/80 dark:border-slate-700 text-sm font-semibold"
                  />

                  <input
                    type="number"
                    min={0.1}
                    step="0.5"
                    value={item.quantity}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((p, i) =>
                          i === idx ? { ...p, quantity: Number(e.target.value) || 1 } : p
                        )
                      )
                    }
                    className="w-16 min-h-[38px] px-2 rounded-xl bg-white dark:bg-[#162647] border border-stone-200/80 dark:border-slate-700 text-sm text-center num-tabular"
                  />

                  <select
                    value={item.unit}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((p, i) =>
                          i === idx ? { ...p, unit: e.target.value as PantryUnit } : p
                        )
                      )
                    }
                    className="min-h-[38px] px-2 rounded-xl bg-white dark:bg-[#162647] border border-stone-200/80 dark:border-slate-700 text-xs font-semibold"
                  >
                    <option value="ud">ud</option>
                    <option value="g">g</option>
                    <option value="kg">kg</option>
                    <option value="L">L</option>
                    <option value="pack">pack</option>
                  </select>

                  <select
                    value={item.location}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((p, i) =>
                          i === idx ? { ...p, location: e.target.value as PantryLocation } : p
                        )
                      )
                    }
                    className="min-h-[38px] px-2 rounded-xl bg-white dark:bg-[#162647] border border-stone-200/80 dark:border-slate-700 text-xs font-semibold"
                  >
                    <option value="fridge">❄️ Nevera</option>
                    <option value="freezer">🧊 Congel.</option>
                    <option value="pantry">🥫 Despensa</option>
                  </select>
                </div>
              ))}
            </div>

            <button
              type="button"
              disabled={saving || selectedCount === 0}
              onClick={() => void handleConfirm()}
              className="w-full min-h-[52px] rounded-2xl btn-primary font-bold text-sm flex items-center justify-center gap-2"
            >
              {saving ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Guardando...
                </>
              ) : (
                `Añadir ${selectedCount} producto${selectedCount === 1 ? "" : "s"} a inventario`
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
