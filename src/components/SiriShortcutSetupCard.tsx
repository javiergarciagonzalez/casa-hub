"use client";

import React, { useEffect, useState } from "react";
import { Sparkles, Copy, Check, Send, BatteryCharging } from "lucide-react";

export function SiriShortcutSetupCard() {
  const [origin, setOrigin] = useState("http://192.168.1.100:3070");
  const [copied, setCopied] = useState(false);
  const [testPhrase, setTestPhrase] = useState("Apunta aguacates a la compra");
  const [testing, setTesting] = useState(false);
  const [testSpeech, setTestSpeech] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined" && window.location.origin) {
      setOrigin(window.location.origin);
    }
  }, []);

  const endpointUrl = `${origin}/api/siri`;

  const copyEndpoint = async () => {
    try {
      await navigator.clipboard.writeText(endpointUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Ignore clipboard failures on non-HTTPS if unsupported
    }
  };

  const runLiveTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testPhrase.trim()) return;
    setTesting(true);
    try {
      const res = await fetch("/api/siri", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: testPhrase.trim() }),
      });
      const json = (await res.json()) as { speech?: string; message?: string };
      setTestSpeech(json.speech || json.message || "OK");
    } catch {
      setTestSpeech("Error al probar el endpoint.");
    } finally {
      setTesting(false);
    }
  };

  return (
    <section className="rounded-3xl bg-white border border-stone-200/80 shadow-sm p-5 lg:p-6 space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-400 via-teal-500 to-sky-500 text-white flex items-center justify-center shadow-md shrink-0">
            <Sparkles className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold">
              Integración “Oye Siri” + Modo Pared iPad Air 4
            </h2>
            <p className="text-xs text-stone-500">
              Controla compra, despensa, temporizadores y YouTube desde el iPad o tu iPhone
            </p>
          </div>
        </div>
      </div>

      {/* Endpoint Copy Box */}
      <div className="rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500 block">
            Endpoint para la app Atajos (POST JSON o GET ?q=...)
          </span>
          <code className="text-sm lg:text-base font-bold text-emerald-700 dark:text-[#B6EADA] break-all">
            {endpointUrl}
          </code>
        </div>
        <button
          type="button"
          onClick={() => void copyEndpoint()}
          className="min-h-[48px] px-4 rounded-xl bg-white dark:bg-[#162647] border border-stone-200/80 font-semibold text-sm flex items-center gap-2 shrink-0"
        >
          {copied ? (
            <>
              <Check className="w-4 h-4 text-emerald-500" />
              Copiado
            </>
          ) : (
            <>
              <Copy className="w-4 h-4" />
              Copiar URL
            </>
          )}
        </button>
      </div>

      {/* 3-Step Apple Shortcut Recipe */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
        <div className="rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 p-4 space-y-2">
          <p className="font-bold text-base">Cómo crear el Atajo en 1 minuto</p>
          <ol className="list-decimal list-inside space-y-1.5 text-stone-600 dark:text-slate-300">
            <li>
              Abre la app <strong>Atajos</strong> en tu iPhone/iPad y crea uno llamado{" "}
              <strong>“Cocina”</strong> (así dirás <em>“Oye Siri, Cocina”</em>).
            </li>
            <li>
              Añade <strong>Solicitar entrada</strong> (Tipo: Texto, pregunta:{" "}
              <em>“¿Qué hacemos?”</em>).
            </li>
            <li>
              Añade <strong>Obtener contenido de URL</strong> → método{" "}
              <code>POST</code> a <code>{endpointUrl}</code> con cuerpo JSON{" "}
              <code>{`{ "text": Entrada proporcionada }`}</code>.
            </li>
            <li>
              Añade <strong>Obtener valor del diccionario</strong> (clave:{" "}
              <code>speech</code>) y después <strong>Leer texto con voz</strong>.
            </li>
          </ol>
        </div>

        <div className="rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 p-4 space-y-2.5">
          <p className="font-bold text-base flex items-center gap-2">
            <BatteryCharging className="w-5 h-5 text-emerald-500" />
            Cuidado automático de batería (iPad Air 4)
          </p>
          <p className="text-stone-600 dark:text-slate-300 text-xs leading-relaxed">
            iPadOS incluye <strong>Gestión de carga de quiosco automática</strong>: al
            detectar que el iPad permanece enchufado varios días seguidos, pausa sola
            la carga alrededor del <strong>80 %</strong> (verás <em>“Carga en espera”</em>{" "}
            en Ajustes → Batería). Combínalo con <strong>Bloqueo automático a 5–10 min</strong>{" "}
            y <strong>Tocar para activar</strong> para mantenerlo siempre frío.
          </p>
          <p className="text-xs text-stone-500">
            Ejemplos para decirle a Siri:{" "}
            <em>
              “Apunta café y leche a la compra”, “Pon un temporizador de 9 minutos para
              la pasta”, “Pon un vídeo de lasaña”, “¿Qué comemos hoy?”
            </em>
          </p>
        </div>
      </div>

      {/* Interactive Live Tester */}
      <form onSubmit={runLiveTest} className="flex flex-col sm:flex-row gap-2.5">
        <input
          type="text"
          value={testPhrase}
          onChange={(e) => setTestPhrase(e.target.value)}
          placeholder="Prueba aquí cualquier frase de Oye Siri..."
          className="flex-1 min-h-[48px] px-4 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 text-sm"
        />
        <button
          type="submit"
          disabled={testing}
          className="min-h-[48px] px-5 rounded-xl btn-primary font-semibold text-sm inline-flex items-center justify-center gap-2 shrink-0"
        >
          <Send className="w-4 h-4" />
          {testing ? "Probando..." : "Simular orden de Siri"}
        </button>
      </form>

      {testSpeech && (
        <div className="rounded-2xl bg-emerald-500/12 border border-emerald-500/30 px-4 py-3 text-sm font-semibold text-emerald-900 dark:text-emerald-200">
          🗣️ Siri responderá: “{testSpeech}”
        </div>
      )}
    </section>
  );
}
