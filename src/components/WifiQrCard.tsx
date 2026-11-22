"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Wifi, Eye, EyeOff, QrCode, X } from "lucide-react";
import QRCode from "qrcode";
import { useApp } from "@/context/AppContext";

function escapeWifiField(val: string): string {
  return val.replace(/([\\;,:"])/g, "\\$1");
}

export function WifiQrCard() {
  const { settings } = useApp();
  const [showPass, setShowPass] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [qrSvg, setQrSvg] = useState("");

  const ssid = settings.wifi_ssid || "";
  const password = settings.wifi_password || "";
  const security = settings.wifi_security || "WPA";

  const wifiPayload = `WIFI:T:${security};S:${escapeWifiField(ssid)};P:${escapeWifiField(
    password
  )};;`;

  useEffect(() => {
    if (!ssid) {
      setQrSvg("");
      return;
    }
    QRCode.toString(wifiPayload, {
      type: "svg",
      margin: 1,
      width: 220,
      color: {
        dark: "#0f1b33",
        light: "#ffffff",
      },
    })
      .then((svg) => setQrSvg(svg))
      .catch(() => setQrSvg(""));
  }, [ssid, wifiPayload]);

  return (
    <>
      <section className="rounded-3xl bg-white border border-stone-200/80 shadow-sm p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Wifi className="w-5 h-5 text-sky-500" />
            <h3 className="text-lg font-bold">Wi-Fi de Casa</h3>
          </div>
          {ssid && (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="min-h-[48px] px-3.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-xs font-semibold flex items-center gap-1.5"
            >
              <QrCode className="w-4 h-4" />
              Invitados
            </button>
          )}
        </div>

        {!ssid ? (
          <div className="rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 p-4 text-sm text-stone-500 space-y-2">
            <p>Aún no has configurado la red Wi-Fi.</p>
            <Link
              href="/settings"
              className="inline-flex min-h-[44px] items-center font-semibold text-stone-900 dark:text-[#B6EADA] underline"
            >
              Configurar en Ajustes →
            </Link>
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 px-4 py-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-stone-500 block">
                Red (SSID)
              </span>
              <span className="font-bold text-base">{ssid}</span>
            </div>

            {security !== "nopass" && (
              <div className="rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 px-4 py-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-xs font-semibold uppercase tracking-wider text-stone-500 block">
                    Contraseña
                  </span>
                  <span className="font-mono text-sm font-semibold">
                    {showPass ? password || "—" : "••••••••••••"}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="min-h-[48px] min-w-[48px] rounded-xl flex items-center justify-center text-stone-500"
                  aria-label={showPass ? "Ocultar contraseña" : "Mostrar contraseña"}
                >
                  {showPass ? (
                    <EyeOff className="w-5 h-5" />
                  ) : (
                    <Eye className="w-5 h-5" />
                  )}
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-white border border-stone-200/80 p-6 text-center space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-bold">Wi-Fi para invitados</h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="min-h-[48px] min-w-[48px] rounded-xl bg-stone-100 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {qrSvg && (
              <div
                className="mx-auto w-56 h-56 rounded-2xl bg-white p-3 border border-stone-200 flex items-center justify-center"
                dangerouslySetInnerHTML={{ __html: qrSvg }}
              />
            )}

            <div className="space-y-1">
              <p className="text-sm text-stone-500">Red</p>
              <p className="text-2xl font-bold">{ssid}</p>
              {security !== "nopass" && (
                <>
                  <p className="text-sm text-stone-500 pt-2">Contraseña</p>
                  <p className="text-xl font-mono font-bold select-all">
                    {password}
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
