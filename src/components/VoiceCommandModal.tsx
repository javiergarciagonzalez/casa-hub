"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { CheckCircle2, AlertCircle, Mic, MicOff, Send, Sparkles, X } from "lucide-react";

interface SpeechRecognitionResultItem {
  isFinal?: boolean;
  0: {
    transcript: string;
  };
}

interface SpeechRecognitionEventLike {
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultItem;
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
  "Añade 4 filetes de ternera al congelador",
  "Apunta que hay 2 litros de leche en la nevera",
  "Hemos comido pollo",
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
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    rec.onresult = (event) => {
      let fullTranscript = "";
      let isFinalResult = false;
      for (let i = 0; i < event.results.length; i++) {
        const resItem = event.results[i];
        fullTranscript += resItem?.[0]?.transcript || "";
        if (resItem?.isFinal) {
          isFinalResult = true;
        }
      }
      const cleaned = fullTranscript.trim();
      if (cleaned) {
        setText(cleaned);
        if (isFinalResult) {
          setListening(false);
          void runCommand(cleaned);
        }
      }
    };
    rec.onerror = (event) => {
      setListening(false);
      const isNotAllowed = event?.error === "not-allowed" || event?.error === "service-not-allowed";
      setFeedback({
        ok: false,
        message: isNotAllowed
          ? "El navegador bloqueó el micrófono (requiere HTTPS). Puedes usar el micrófono del teclado del móvil."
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
            className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xl flex items-end sm:items-center justify-center p-3 sm:p-5"
            onClick={() => setOpen(false)}
          >
            <div
              className="w-full max-w-lg max-h-[88dvh] overflow-y-auto rounded-[32px] bg-white/85 dark:bg-[#0b162c]/88 backdrop-blur-3xl border border-white/80 dark:border-white/15 shadow-[0_24px_60px_-15px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_24px_60px_-15px_rgba(0,0,0,0.8),inset_0_1px_0_rgba(255,255,255,0.16)] p-5 sm:p-6 space-y-5 text-stone-900 dark:text-[#f4fbf9]"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-emerald-400 via-teal-500 to-sky-500 text-white flex items-center justify-center shadow-lg shadow-emerald-500/25 shrink-0">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-lg font-semibold tracking-tight truncate">
                      Asistente de Cocina
                    </h2>
                    <p className="text-xs text-stone-500 dark:text-slate-400 truncate">
                      IA local · Despensa y Compra
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center bg-black/5 hover:bg-black/10 dark:bg-white/10 dark:hover:bg-white/15 text-stone-700 dark:text-slate-200 shrink-0"
                  aria-label="Cerrar"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Dynamic Island Live Status Pill (Listening / Thinking) */}
              {(listening || loading) && (
                <div
                  className={`rounded-[24px] p-4 flex items-center gap-4 border transition-all ${
                    listening
                      ? "bg-gradient-to-r from-emerald-500/20 via-teal-500/15 to-sky-500/20 border-emerald-400/40"
                      : "animate-think-shimmer bg-gradient-to-r from-indigo-500/20 via-sky-500/20 to-emerald-400/20 border-sky-400/40"
                  }`}
                >
                  {listening ? (
                    <>
                      <div className="h-11 w-11 rounded-full bg-gradient-to-br from-emerald-400 to-teal-600 text-white flex items-center justify-center animate-siri-pulse shrink-0">
                        <Mic className="w-5 h-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-emerald-800 dark:text-emerald-200">
                          Escuchando… habla ahora
                        </p>
                        <p className="text-xs text-emerald-700/80 dark:text-emerald-300/80 truncate">
                          {text ? `"${text}"` : "Di qué hay o qué habéis comido"}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 h-7 shrink-0" aria-hidden="true">
                        {[0, 150, 300, 100, 250].map((delay, idx) => (
                          <span
                            key={idx}
                            style={{ animationDelay: `${delay}ms` }}
                            className="w-1 h-6 rounded-full bg-emerald-500 dark:bg-emerald-300 animate-voice-wave"
                          />
                        ))}
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="relative h-11 w-11 rounded-full bg-gradient-to-tr from-sky-500 via-indigo-500 to-emerald-400 p-[2px] shrink-0">
                        <div className="h-full w-full rounded-full bg-white/90 dark:bg-[#0b162c]/90 flex items-center justify-center">
                          <Sparkles className="w-5 h-5 text-sky-500 dark:text-[#B6EADA] animate-spin" />
                        </div>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-sky-900 dark:text-sky-100">
                          Pensando con IA local…
                        </p>
                        <p className="text-xs text-sky-700/80 dark:text-sky-300/80 truncate">
                          Analizando tu orden para actualizar CasaHub
                        </p>
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* Input + Siri Mic + Send */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void runCommand(text);
                }}
                className="flex items-center gap-2.5"
              >
                {speechSupported && (
                  <button
                    type="button"
                    onClick={toggleListening}
                    disabled={loading}
                    className={`min-h-[52px] min-w-[52px] rounded-full flex items-center justify-center shrink-0 transition-all shadow-lg ${
                      listening
                        ? "bg-rose-500 text-white animate-siri-pulse shadow-rose-500/35"
                        : "bg-gradient-to-br from-emerald-500 to-teal-600 text-white hover:brightness-110 shadow-emerald-500/30"
                    } disabled:opacity-40`}
                    aria-label={listening ? "Detener micrófono" : "Hablar"}
                    title={listening ? "Toca para parar" : "Dictar por voz"}
                  >
                    {listening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                  </button>
                )}

                <input
                  type="text"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  disabled={loading}
                  placeholder='Ej: "Añade 4 filetes al congelador"'
                  className="flex-1 min-w-0 min-h-[52px] px-4 rounded-2xl border border-black/10 dark:border-white/15 bg-black/[0.04] dark:bg-white/[0.06] text-stone-900 dark:text-[#f4fbf9] placeholder:text-stone-400 dark:placeholder:text-slate-400 text-base focus:outline-none focus:ring-2 focus:ring-emerald-500/60"
                />

                <button
                  type="submit"
                  disabled={loading || !text.trim()}
                  className="min-h-[52px] min-w-[52px] rounded-full flex items-center justify-center bg-stone-900 text-white dark:bg-[#B6EADA] dark:text-[#060b19] font-semibold shadow-md disabled:opacity-35 shrink-0"
                  aria-label="Enviar comando"
                >
                  <Send className="w-5 h-5" />
                </button>
              </form>

              {!speechSupported && (
                <p className="text-xs text-stone-500 dark:text-slate-400 px-1">
                  Usa el micrófono del teclado de tu móvil o escribe la orden directamente.
                </p>
              )}

              {/* Feedback Card */}
              {feedback && !loading && (
                <div
                  className={`rounded-2xl px-4 py-3.5 text-sm font-medium flex items-start gap-2.5 border ${
                    feedback.ok
                      ? "bg-emerald-500/12 text-emerald-900 dark:text-emerald-200 border-emerald-500/25"
                      : "bg-amber-500/12 text-amber-900 dark:text-amber-200 border-amber-500/25"
                  }`}
                >
                  {feedback.ok ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  )}
                  <span>{feedback.message}</span>
                </div>
              )}

              {/* Quick Suggestions */}
              <div className="space-y-2.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-slate-400 px-1">
                  Prueba diciendo o pulsando
                </p>
                <div className="flex flex-wrap gap-2">
                  {EXAMPLE_COMMANDS.map((example) => (
                    <button
                      key={example}
                      type="button"
                      disabled={loading}
                      onClick={() => {
                        setText(example);
                        void runCommand(example);
                      }}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-medium bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.08] dark:hover:bg-white/[0.14] border border-black/[0.06] dark:border-white/[0.08] text-stone-800 dark:text-slate-100 text-left transition-colors disabled:opacity-40"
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
        className="min-h-[48px] min-w-[48px] px-3.5 rounded-2xl flex items-center justify-center gap-2 bg-gradient-to-r from-emerald-500/15 to-sky-500/15 hover:from-emerald-500/25 hover:to-sky-500/25 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 transition-all"
        aria-label="Asistente de voz"
        title="Asistente de voz"
      >
        <Mic className="w-5 h-5" />
        <span className="hidden sm:inline text-sm font-medium">Voz</span>
      </button>
      {modalContent}
    </>
  );
}
