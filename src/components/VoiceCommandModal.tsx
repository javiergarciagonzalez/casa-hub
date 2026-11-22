"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Mic, MicOff, Send, Sparkles, X } from "lucide-react";

interface SpeechRecognitionEventLike {
  results: {
    [index: number]: {
      [index: number]: {
        transcript: string;
      };
    };
  };
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const EXAMPLE_COMMANDS = [
  "Apunta que hay 2 litros de leche en la nevera",
  "Hemos comido pollo",
  "Borra huevos del inventario",
  "Apunta pan a la compra",
  "¿Qué hay en la nevera?",
];

export function VoiceCommandButton() {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [listening, setListening] = useState(false);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [speechSupported, setSpeechSupported] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    setMounted(true);
    if (typeof window !== "undefined") {
      const win = window as unknown as {
        SpeechRecognition?: new () => SpeechRecognitionLike;
        webkitSpeechRecognition?: new () => SpeechRecognitionLike;
      };
      setSpeechSupported(Boolean(win.SpeechRecognition || win.webkitSpeechRecognition));
    }
  }, []);

  const runCommand = async (cmdText: string) => {
    const trimmed = cmdText.trim();
    if (!trimmed) return;
    setLoading(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/voice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: trimmed }),
      });
      const json = await res.json();
      setFeedback({
        ok: Boolean(json.ok),
        message: json.message || json.error || "Comando procesado.",
      });
      if (json.ok) {
        router.refresh();
        window.dispatchEvent(new CustomEvent("casahub:voice-updated", { detail: json }));
      }
    } catch {
      setFeedback({
        ok: false,
        message: "No se pudo conectar con CasaHub.",
      });
    } finally {
      setLoading(false);
    }
  };

  const toggleListening = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) return;

    const rec = new SpeechRec();
    rec.lang = "es-ES";
    rec.interimResults = false;
    rec.maxAlternatives = 1;

    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || "";
      if (transcript) {
        setText(transcript);
        void runCommand(transcript);
      }
    };
    rec.onerror = (event) => {
      setListening(false);
      const isNotAllowed = event?.error === "not-allowed" || event?.error === "service-not-allowed";
      setFeedback({
        ok: false,
        message: isNotAllowed
          ? "El navegador bloqueó el micrófono (en móvil suele requerir HTTPS). Puedes usar el micrófono del teclado del móvil."
          : "No se pudo capturar el audio. Prueba de nuevo o escribe el comando.",
      });
    };
    rec.onend = () => {
      setListening(false);
    };

    recognitionRef.current = rec;
    setFeedback(null);
    setListening(true);
    rec.start();
  };

  const modalContent =
    mounted && open
      ? createPortal(
          <div
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-md flex items-end sm:items-center justify-center p-3 sm:p-4"
            onClick={() => setOpen(false)}
          >
            <div
              className="w-full max-w-lg max-h-[85dvh] overflow-y-auto rounded-3xl bg-white/95 dark:bg-[#0f1b33]/95 backdrop-blur-2xl border border-white/80 dark:border-white/15 shadow-2xl p-5 space-y-4 text-stone-900 dark:text-[#f4fbf9]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="h-9 w-9 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 flex items-center justify-center shrink-0">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <h2 className="text-lg font-semibold truncate">Comando rápido de cocina</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="min-h-[48px] min-w-[48px] rounded-2xl flex items-center justify-center bg-stone-100 dark:bg-[#162647] text-stone-700 dark:text-slate-200 shrink-0"
                  aria-label="Cerrar"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void runCommand(text);
                }}
                className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
              >
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  {speechSupported && (
                    <button
                      type="button"
                      onClick={toggleListening}
                      className={`min-h-[48px] min-w-[48px] rounded-2xl flex items-center justify-center shrink-0 transition-colors ${
                        listening
                          ? "bg-rose-600 text-white animate-pulse"
                          : "bg-emerald-600 text-white hover:bg-emerald-700"
                      }`}
                      aria-label={listening ? "Detener micrófono" : "Hablar"}
                      title={listening ? "Escuchando..." : "Dictar por voz"}
                    >
                      {listening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                    </button>
                  )}

                  <input
                    type="text"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder='Ej: "Hemos comido pollo"'
                    className="flex-1 min-w-0 min-h-[48px] px-3.5 rounded-2xl border border-stone-200 dark:border-white/15 bg-stone-100/90 dark:bg-[#060b19]/80 text-stone-900 dark:text-[#f4fbf9] placeholder:text-stone-400 dark:placeholder:text-slate-400 text-base focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading || !text.trim()}
                  className="min-h-[48px] px-5 rounded-2xl flex items-center justify-center gap-2 bg-stone-900 text-white dark:bg-[#B6EADA] dark:text-[#060b19] font-semibold disabled:opacity-40 shrink-0"
                  aria-label="Enviar comando"
                >
                  <Send className="w-5 h-5" />
                  <span className="sm:hidden">Enviar</span>
                </button>
              </form>

              {!speechSupported && (
                <p className="text-xs text-stone-500 dark:text-slate-400">
                  Tip: en móvil sobre HTTP el micrófono web puede estar desactivado; puedes pulsar el micrófono del teclado de tu móvil para dictar aquí.
                </p>
              )}

              {feedback && (
                <div
                  className={`rounded-2xl px-4 py-3 text-sm font-medium ${
                    feedback.ok
                      ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border border-emerald-500/25"
                      : "bg-amber-500/15 text-amber-800 dark:text-amber-200 border border-amber-500/25"
                  }`}
                >
                  {feedback.message}
                </div>
              )}

              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-stone-500 dark:text-slate-400">
                  Ejemplos rápidos (pulsa para probar)
                </p>
                <div className="flex flex-wrap gap-2">
                  {EXAMPLE_COMMANDS.map((example) => (
                    <button
                      key={example}
                      type="button"
                      onClick={() => {
                        setText(example);
                        void runCommand(example);
                      }}
                      className="min-h-[40px] px-3 py-2 rounded-xl text-xs font-medium bg-stone-100 hover:bg-stone-200 dark:bg-[#162647] dark:hover:bg-[#1e3358] text-stone-800 dark:text-slate-100 text-left transition-colors"
                    >
                      {example}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          setFeedback(null);
        }}
        className="min-h-[48px] min-w-[48px] px-3 rounded-xl flex items-center justify-center gap-2 bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/25 dark:text-emerald-300 transition-colors"
        aria-label="Comando rápido de voz"
        title="Voz / Comando rápido"
      >
        <Mic className="w-5 h-5" />
        <span className="hidden sm:inline text-sm font-medium">Voz</span>
      </button>
      {modalContent}
    </>
  );
}
