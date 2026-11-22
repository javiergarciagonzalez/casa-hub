"use client";

import React, { useEffect, useRef, useState } from "react";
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
    rec.onerror = () => {
      setListening(false);
      setFeedback({
        ok: false,
        message: "No se pudo capturar el audio. Revisa el permiso del micrófono.",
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

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          setFeedback(null);
        }}
        className="min-h-[48px] min-w-[48px] px-3 rounded-xl flex items-center justify-center gap-2 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300 transition-colors"
        aria-label="Comando rápido de voz"
        title="Voz / Comando rápido"
      >
        <Mic className="w-5 h-5" />
        <span className="hidden sm:inline text-sm font-medium">Voz</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#0f1b33] border border-stone-200 dark:border-slate-700 shadow-2xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                <h2 className="text-lg font-semibold">Comando rápido de cocina</h2>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="min-h-[48px] min-w-[48px] rounded-xl flex items-center justify-center bg-stone-100 dark:bg-slate-800 text-stone-600 dark:text-stone-300"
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
              className="flex items-center gap-2"
            >
              {speechSupported && (
                <button
                  type="button"
                  onClick={toggleListening}
                  className={`min-h-[48px] min-w-[48px] rounded-xl flex items-center justify-center shrink-0 transition-colors ${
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
                placeholder='Ej: "Hemos comido pollo" o "Hay leche"'
                className="flex-1 min-h-[48px] px-3.5 rounded-xl border border-stone-200 dark:border-slate-700 bg-stone-50 dark:bg-[#060b19] text-base focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />

              <button
                type="submit"
                disabled={loading || !text.trim()}
                className="min-h-[48px] min-w-[48px] px-4 rounded-xl flex items-center justify-center bg-stone-900 text-white dark:bg-[#B6EADA] dark:text-[#060b19] font-medium disabled:opacity-40"
                aria-label="Enviar comando"
              >
                <Send className="w-5 h-5" />
              </button>
            </form>

            {feedback && (
              <div
                className={`rounded-xl px-4 py-3 text-sm font-medium ${
                  feedback.ok
                    ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200"
                    : "bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-200"
                }`}
              >
                {feedback.message}
              </div>
            )}

            <div className="space-y-2">
              <p className="text-xs font-medium uppercase tracking-wide text-stone-500">
                Ejemplos rápidos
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
                    className="min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-medium bg-stone-100 hover:bg-stone-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-stone-700 dark:text-stone-200 text-left transition-colors"
                  >
                    {example}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
