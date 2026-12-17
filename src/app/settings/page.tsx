"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Users,
  MapPin,
  Calendar,
  Monitor,
  Wifi,
  Lock,
  Plus,
  Trash2,
  Search,
  Save,
  Sun,
  Moon,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { SiriShortcutSetupCard } from "@/components/SiriShortcutSetupCard";

interface IcalFeedDTO {
  id: number;
  name: string;
  url: string;
  color: string;
  member_id: number | null;
  is_enabled: number;
  last_synced_at: string | null;
  last_error: string | null;
}

interface GeoResult {
  id: number;
  name: string;
  country: string;
  admin1?: string;
  latitude: number;
  longitude: number;
}

export default function SettingsPage() {
  const {
    theme,
    setTheme,
    members,
    refreshMembers,
    settings,
    refreshSettings,
  } = useApp();

  // PIN gate
  const configuredPin = settings.settings_pin || "";
  const [unlocked, setUnlocked] = useState(false);
  const [pinAttempt, setPinAttempt] = useState("");
  const [pinError, setPinError] = useState(false);

  // Members form
  const [newMemberName, setNewMemberName] = useState("");
  const [newMemberEmoji, setNewMemberEmoji] = useState("🙂");
  const [newMemberColor, setNewMemberColor] = useState("#3b82f6");
  const [newMemberIsPet, setNewMemberIsPet] = useState(false);

  // Location form
  const [locName, setLocName] = useState(settings.location_name || "Madrid");
  const [locLat, setLocLat] = useState(settings.location_lat || "40.4168");
  const [locLon, setLocLon] = useState(settings.location_lon || "-3.7038");
  const [cityQuery, setCityQuery] = useState("");
  const [cityResults, setCityResults] = useState<GeoResult[]>([]);

  // iCal feeds
  const [feeds, setFeeds] = useState<IcalFeedDTO[]>([]);
  const [feedName, setFeedName] = useState("");
  const [feedUrl, setFeedUrl] = useState("");
  const [feedColor, setFeedColor] = useState("#10b981");

  // Appearance & Ambient
  const [autoDarkEnabled, setAutoDarkEnabled] = useState(
    settings.auto_dark_enabled === "true"
  );
  const [autoDarkStart, setAutoDarkStart] = useState(
    settings.auto_dark_start || "21:30"
  );
  const [autoDarkEnd, setAutoDarkEnd] = useState(
    settings.auto_dark_end || "07:30"
  );
  const [ambientMinutes, setAmbientMinutes] = useState(
    settings.ambient_idle_minutes || "10"
  );

  // Wi-Fi
  const [wifiSsid, setWifiSsid] = useState(settings.wifi_ssid || "");
  const [wifiPassword, setWifiPassword] = useState(settings.wifi_password || "");
  const [wifiSecurity, setWifiSecurity] = useState(
    settings.wifi_security || "WPA"
  );

  // Google OAuth (Calendar + Google Tasks)
  const [googleClientId, setGoogleClientId] = useState(
    settings.google_client_id || ""
  );
  const [googleClientSecret, setGoogleClientSecret] = useState(
    settings.google_client_secret || ""
  );
  const [googleShowPrimary, setGoogleShowPrimary] = useState(
    settings.google_show_primary_calendar === "true"
  );
  const [googleDefaultCalendarId, setGoogleDefaultCalendarId] = useState(
    settings.google_default_calendar_id || ""
  );
  const googleConnected = Boolean(settings.google_refresh_token);

  // Mealie (NAS Recipe Server)
  const [mealieUrl, setMealieUrl] = useState(
    settings.mealie_url || "http://mealie:9000"
  );
  const [mealieToken, setMealieToken] = useState(settings.mealie_api_token || "");

  // Optional NAS Integrations (Telegram, Home Assistant, Overseerr)
  const [tgToken, setTgToken] = useState(settings.telegram_bot_token || "");
  const [tgChatId, setTgChatId] = useState(settings.telegram_chat_id || "");
  const [haUrl, setHaUrl] = useState(settings.ha_url || "");
  const [haToken, setHaToken] = useState(settings.ha_token || "");
  const [haEntities, setHaEntities] = useState(settings.ha_entities || "");
  const [overseerrUrl, setOverseerrUrl] = useState(settings.overseerr_url || "");
  const [overseerrKey, setOverseerrKey] = useState(settings.overseerr_api_key || "");

  // Security PIN
  const [newPin, setNewPin] = useState(settings.settings_pin || "");
  const [toast, setToast] = useState("");

  useEffect(() => {
    setLocName(settings.location_name || "Madrid");
    setLocLat(settings.location_lat || "40.4168");
    setLocLon(settings.location_lon || "-3.7038");
    setAutoDarkEnabled(settings.auto_dark_enabled === "true");
    setAutoDarkStart(settings.auto_dark_start || "21:30");
    setAutoDarkEnd(settings.auto_dark_end || "07:30");
    setAmbientMinutes(settings.ambient_idle_minutes || "10");
    setWifiSsid(settings.wifi_ssid || "");
    setWifiPassword(settings.wifi_password || "");
    setWifiSecurity(settings.wifi_security || "WPA");
    setGoogleClientId(settings.google_client_id || "");
    setGoogleClientSecret(settings.google_client_secret || "");
    setGoogleShowPrimary(settings.google_show_primary_calendar === "true");
    setGoogleDefaultCalendarId(settings.google_default_calendar_id || "");
    setMealieUrl(settings.mealie_url || "http://mealie:9000");
    setMealieToken(settings.mealie_api_token || "");
    setTgToken(settings.telegram_bot_token || "");
    setTgChatId(settings.telegram_chat_id || "");
    setHaUrl(settings.ha_url || "");
    setHaToken(settings.ha_token || "");
    setHaEntities(settings.ha_entities || "");
    setOverseerrUrl(settings.overseerr_url || "");
    setOverseerrKey(settings.overseerr_api_key || "");
    setNewPin(settings.settings_pin || "");
  }, [settings]);

  const loadFeeds = useCallback(async () => {
    const res = await fetch("/api/calendar/ical-feeds", { cache: "no-store" });
    if (res.ok) setFeeds((await res.json()) as IcalFeedDTO[]);
  }, []);

  useEffect(() => {
    void loadFeeds();
  }, [loadFeeds]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3000);
  };

  const saveSettingsPatch = async (patch: Record<string, string>, msg: string) => {
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      await refreshSettings();
      showToast(msg);
    }
  };

  const handlePinDigit = (digit: string) => {
    const next = pinAttempt + digit;
    setPinError(false);
    if (next.length >= 4) {
      if (next === configuredPin) {
        setUnlocked(true);
        setPinAttempt("");
      } else {
        setPinError(true);
        setPinAttempt("");
      }
    } else {
      setPinAttempt(next);
    }
  };

  if (configuredPin.length === 4 && !unlocked) {
    return (
      <div className="max-w-sm mx-auto rounded-3xl bg-white border border-stone-200/80 shadow-sm p-6 text-center space-y-5 mt-8">
        <Lock className="w-10 h-10 mx-auto text-stone-500" />
        <div>
          <h2 className="text-xl font-bold">Ajustes protegidos</h2>
          <p className="text-sm text-stone-500 mt-1">
            Introduce el PIN de 4 dígitos
          </p>
        </div>

        <div className="flex justify-center gap-3">
          {[0, 1, 2, 3].map((i) => (
            <span
              key={i}
              className={`w-4 h-4 rounded-full border ${
                i < pinAttempt.length
                  ? "bg-stone-900 dark:bg-[#B6EADA] border-transparent"
                  : "border-stone-400"
              }`}
            />
          ))}
        </div>

        {pinError && (
          <p className="text-sm text-rose-600 font-semibold">PIN incorrecto</p>
        )}

        <div className="grid grid-cols-3 gap-3">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "⌫"].map(
            (key, idx) =>
              key === "" ? (
                <div key={idx} />
              ) : (
                <button
                  key={idx}
                  type="button"
                  onClick={() =>
                    key === "⌫"
                      ? setPinAttempt((p) => p.slice(0, -1))
                      : handlePinDigit(key)
                  }
                  className="min-h-[56px] rounded-2xl bg-stone-100 hover:bg-stone-200 text-xl font-bold num-tabular"
                >
                  {key}
                </button>
              )
          )}
        </div>
      </div>
    );
  }

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemberName.trim()) return;
    const res = await fetch("/api/members", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newMemberName.trim(),
        avatar_emoji: newMemberEmoji || "🙂",
        color: newMemberColor,
        is_pet: newMemberIsPet ? 1 : 0,
      }),
    });
    if (res.ok) {
      setNewMemberName("");
      await refreshMembers();
      showToast("Miembro añadido");
    }
  };

  const handleDeleteMember = async (id: number) => {
    await fetch(`/api/members/${id}`, { method: "DELETE" });
    await refreshMembers();
  };

  const handleCitySearch = async () => {
    if (!cityQuery.trim()) return;
    const res = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
        cityQuery.trim()
      )}&count=5&language=es`
    );
    if (res.ok) {
      const data = await res.json();
      setCityResults((data.results as GeoResult[]) || []);
    }
  };

  const handleAddFeed = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedName.trim() || !feedUrl.trim()) return;
    const res = await fetch("/api/calendar/ical-feeds", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: feedName.trim(),
        url: feedUrl.trim(),
        color: feedColor,
      }),
    });
    if (res.ok) {
      setFeedName("");
      setFeedUrl("");
      void loadFeeds();
      showToast("Calendario iCal añadido");
    }
  };

  const handleToggleFeed = async (feed: IcalFeedDTO) => {
    await fetch(`/api/calendar/ical-feeds/${feed.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_enabled: feed.is_enabled === 1 ? 0 : 1 }),
    });
    void loadFeeds();
  };

  const handleDeleteFeed = async (id: number) => {
    await fetch(`/api/calendar/ical-feeds/${id}`, { method: "DELETE" });
    void loadFeeds();
  };

  return (
    <div className="space-y-6 max-w-5xl">
      {toast && (
        <div className="rounded-2xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-800 dark:text-emerald-200 px-4 py-3 font-semibold text-sm">
          {toast}
        </div>
      )}

      {/* 0. Oye Siri & iPad Air 4 Wall Mode Setup */}
      <SiriShortcutSetupCard />

      {/* 1. Members */}
      <section className="rounded-3xl bg-white border border-stone-200/80 shadow-sm p-5 lg:p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <Users className="w-5 h-5 text-stone-500" />
          <h2 className="text-lg font-bold">Miembros del Hogar</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
          {members.map((m) => (
            <div
              key={m.id}
              className="flex items-center justify-between gap-2 rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 px-4 py-3"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="text-2xl">{m.avatar_emoji}</span>
                <div className="min-w-0">
                  <p className="font-semibold text-sm truncate">{m.name}</p>
                  <span
                    className="inline-block w-3 h-3 rounded-full"
                    style={{ backgroundColor: m.color }}
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleDeleteMember(m.id)}
                className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-rose-600"
                aria-label={`Eliminar ${m.name}`}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>

        <form onSubmit={handleAddMember} className="flex flex-wrap gap-2">
          <input
            type="text"
            value={newMemberEmoji}
            onChange={(e) => setNewMemberEmoji(e.target.value)}
            className="w-16 min-h-[48px] px-2 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 text-center text-xl"
            aria-label="Emoji"
          />
          <input
            type="text"
            value={newMemberName}
            onChange={(e) => setNewMemberName(e.target.value)}
            placeholder="Nombre"
            className="flex-1 min-w-[160px] min-h-[48px] px-4 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80"
          />
          <input
            type="color"
            value={newMemberColor}
            onChange={(e) => setNewMemberColor(e.target.value)}
            className="w-12 h-12 rounded-xl border border-stone-200/80 cursor-pointer"
          />
          <label className="min-h-[48px] px-3 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={newMemberIsPet}
              onChange={(e) => setNewMemberIsPet(e.target.checked)}
              className="w-4 h-4"
            />
            Mascota
          </label>
          <button
            type="submit"
            className="min-h-[48px] px-5 rounded-xl btn-primary font-semibold text-sm flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Añadir
          </button>
        </form>
      </section>

      {/* 2. Location & Weather */}
      <section className="rounded-3xl bg-white border border-stone-200/80 shadow-sm p-5 lg:p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <MapPin className="w-5 h-5 text-stone-500" />
          <h2 className="text-lg font-bold">Ubicación y Tiempo (Open-Meteo)</h2>
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            value={cityQuery}
            onChange={(e) => setCityQuery(e.target.value)}
            placeholder="Buscar ciudad (ej: Valencia, Bilbao...)"
            className="flex-1 min-h-[48px] px-4 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80"
          />
          <button
            type="button"
            onClick={() => void handleCitySearch()}
            className="min-h-[48px] px-4 rounded-xl bg-stone-100 hover:bg-stone-200 font-semibold text-sm flex items-center gap-2"
          >
            <Search className="w-4 h-4" />
            Buscar ciudad
          </button>
        </div>

        {cityResults.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {cityResults.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setLocName(c.name);
                  setLocLat(String(c.latitude));
                  setLocLon(String(c.longitude));
                  setCityResults([]);
                }}
                className="min-h-[44px] px-3.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-xs font-semibold"
              >
                {c.name} ({c.admin1 ? `${c.admin1}, ` : ""}
                {c.country})
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            value={locName}
            onChange={(e) => setLocName(e.target.value)}
            placeholder="Ciudad"
            className="min-h-[48px] px-4 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80"
          />
          <input
            type="text"
            value={locLat}
            onChange={(e) => setLocLat(e.target.value)}
            placeholder="Latitud"
            className="min-h-[48px] px-4 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 num-tabular"
          />
          <input
            type="text"
            value={locLon}
            onChange={(e) => setLocLon(e.target.value)}
            placeholder="Longitud"
            className="min-h-[48px] px-4 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 num-tabular"
          />
        </div>

        <button
          type="button"
          onClick={() =>
            void saveSettingsPatch(
              {
                location_name: locName,
                location_lat: locLat,
                location_lon: locLon,
              },
              "Ubicación guardada"
            )
          }
          className="min-h-[48px] px-5 rounded-xl btn-primary font-semibold text-sm inline-flex items-center gap-2"
        >
          <Save className="w-4 h-4" />
          Guardar ubicación
        </button>
      </section>

      {/* 3. External iCal Feeds */}
      <section className="rounded-3xl bg-white border border-stone-200/80 shadow-sm p-5 lg:p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <Calendar className="w-5 h-5 text-stone-500" />
          <h2 className="text-lg font-bold">Calendarios Externos (iCal .ics)</h2>
        </div>

        <div className="space-y-2">
          {feeds.map((f) => (
            <div
              key={f.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 px-4 py-3"
            >
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-sm flex items-center gap-2">
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: f.color }}
                  />
                  {f.name}
                </p>
                <p className="text-xs text-stone-500 truncate">{f.url}</p>
                {f.last_error && (
                  <p className="text-xs text-rose-600 mt-0.5">
                    Error: {f.last_error}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleToggleFeed(f)}
                  className="min-h-[44px] px-3 rounded-xl bg-white dark:bg-[#162647] border border-stone-200/80 text-xs font-semibold"
                >
                  {f.is_enabled === 1 ? "Activo" : "Pausado"}
                </button>
                <button
                  type="button"
                  onClick={() => void handleDeleteFeed(f.id)}
                  className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-rose-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <form onSubmit={handleAddFeed} className="flex flex-wrap gap-2">
          <input
            type="text"
            value={feedName}
            onChange={(e) => setFeedName(e.target.value)}
            placeholder="Nombre (ej: Google Gon)"
            className="min-h-[48px] px-4 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80"
          />
          <input
            type="url"
            value={feedUrl}
            onChange={(e) => setFeedUrl(e.target.value)}
            placeholder="https://.../basic.ics"
            className="flex-1 min-w-[200px] min-h-[48px] px-4 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80"
          />
          <input
            type="color"
            value={feedColor}
            onChange={(e) => setFeedColor(e.target.value)}
            className="w-12 h-12 rounded-xl border border-stone-200/80 cursor-pointer"
          />
          <button
            type="submit"
            className="min-h-[48px] px-5 rounded-xl btn-primary font-semibold text-sm"
          >
            Añadir feed
          </button>
        </form>
      </section>

      {/* 3.5 Google Tasks & Calendar Bidireccional (OAuth) */}
      <section className="rounded-3xl bg-white border border-stone-200/80 shadow-sm p-5 lg:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold">
              Google Tasks & Calendar (Sincronización bidireccional)
            </h2>
            <p className="text-xs text-stone-500">
              Para mostrar tus tareas de Google y que al completarlas en el iPad se
              actualicen en Google Calendar.
            </p>
          </div>
          <span
            className={`text-xs font-bold px-3 py-1 rounded-full ${
              googleConnected
                ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                : "bg-stone-100 text-stone-600"
            }`}
          >
            {googleConnected ? "✓ Conectado a Google" : "No conectado"}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            type="text"
            value={googleClientId}
            onChange={(e) => setGoogleClientId(e.target.value)}
            placeholder="Google OAuth Client ID"
            className="min-h-[48px] px-4 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 text-sm"
          />
          <input
            type="password"
            value={googleClientSecret}
            onChange={(e) => setGoogleClientSecret(e.target.value)}
            placeholder="Google OAuth Client Secret"
            className="min-h-[48px] px-4 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 text-sm"
          />
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() =>
              void saveSettingsPatch(
                {
                  google_client_id: googleClientId.trim(),
                  google_client_secret: googleClientSecret.trim(),
                },
                "Credenciales Google guardadas"
              )
            }
            className="min-h-[48px] px-5 rounded-xl bg-stone-100 hover:bg-stone-200 font-semibold text-sm"
          >
            Guardar credenciales
          </button>

          {googleClientId.trim() && googleClientSecret.trim() && (
            <button
              type="button"
              onClick={async () => {
                await saveSettingsPatch(
                  {
                    google_client_id: googleClientId.trim(),
                    google_client_secret: googleClientSecret.trim(),
                  },
                  "Conectando con Google..."
                );
                window.location.assign("/api/google/auth");
              }}
              className="min-h-[48px] px-5 rounded-xl btn-primary font-semibold text-sm inline-flex items-center"
            >
              {googleConnected ? "Reconectar con Google" : "Conectar con Google →"}
            </button>
          )}
        </div>

        <div className="pt-2 border-t border-stone-200/70 space-y-3">
          <label className="flex items-start gap-3 min-h-[48px] py-1 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={googleShowPrimary}
              onChange={(e) => {
                const next = e.target.checked;
                setGoogleShowPrimary(next);
                void saveSettingsPatch(
                  { google_show_primary_calendar: next ? "true" : "false" },
                  next
                    ? "Calendario personal de Google activado"
                    : "Calendario personal de Google oculto"
                );
              }}
              className="w-5 h-5 mt-0.5 shrink-0"
            />
            <span>
              <span className="font-semibold block">
                Mostrar eventos de mi calendario personal de Google (primary)
              </span>
              <span className="text-xs text-stone-500 block">
                Si está desactivado, solo se mostrarán los calendarios añadidos arriba
                (como Familia) y tus tareas de Google.
              </span>
            </span>
          </label>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
            <label
              htmlFor="google-default-calendar"
              className="text-sm font-medium shrink-0"
            >
              Calendario destino al crear eventos:
            </label>
            <select
              id="google-default-calendar"
              value={googleDefaultCalendarId}
              onChange={(e) => {
                const next = e.target.value;
                setGoogleDefaultCalendarId(next);
                void saveSettingsPatch(
                  { google_default_calendar_id: next },
                  "Calendario destino actualizado"
                );
              }}
              className="min-h-[48px] px-3 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 text-sm flex-1"
            >
              <option value="">
                Automático (primer calendario externo / Familia)
              </option>
              {feeds
                .map((feed) => {
                  const match = feed.url.match(
                    /^https?:\/\/calendar\.google\.com\/calendar\/ical\/([^/]+)\//i
                  );
                  if (!match?.[1]) return null;
                  try {
                    const calId = decodeURIComponent(match[1]);
                    return { id: calId, name: feed.name };
                  } catch {
                    return { id: match[1], name: feed.name };
                  }
                })
                .filter((item): item is { id: string; name: string } => item !== null)
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} ({item.id})
                  </option>
                ))}
              <option value="primary">Calendario personal de Google (primary)</option>
            </select>
          </div>
        </div>

        <p className="text-xs text-stone-500">
          URI de redirección autorizada en Google Cloud Console:{" "}
          <code className="font-mono font-semibold select-all">
            {typeof window !== "undefined"
              ? `${window.location.origin}/api/google/callback`
              : "https://casa.garciagon.com/api/google/callback"}
          </code>
        </p>
      </section>

      {/* 3.6 Mealie (Recetario en NAS) */}
      <section className="rounded-3xl bg-white border border-stone-200/80 shadow-sm p-5 lg:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold">Mealie (Recetario y Scraper en NAS)</h2>
            <p className="text-xs text-stone-500">
              Conecta tu instancia de Mealie para importar recetas de webs españolas
              (Directo al Paladar, Recetas de Rechupete, Bon Viveur...) con fotos reales.
            </p>
          </div>
          <span
            className={`text-xs font-bold px-3 py-1 rounded-full ${
              mealieToken.trim()
                ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                : "bg-stone-100 text-stone-600"
            }`}
          >
            {mealieToken.trim() ? "✓ Token configurado" : "Sin configurar"}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            type="url"
            value={mealieUrl}
            onChange={(e) => setMealieUrl(e.target.value)}
            placeholder="URL de Mealie (ej: http://mealie:9000)"
            className="min-h-[48px] px-4 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 text-sm"
          />
          <input
            type="password"
            value={mealieToken}
            onChange={(e) => setMealieToken(e.target.value)}
            placeholder="API Token de Mealie (Perfil → API Tokens)"
            className="min-h-[48px] px-4 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 text-sm"
          />
        </div>

        <button
          type="button"
          onClick={() =>
            void saveSettingsPatch(
              {
                mealie_url: mealieUrl.trim(),
                mealie_api_token: mealieToken.trim(),
              },
              "Conexión con Mealie guardada"
            )
          }
          className="min-h-[48px] px-5 rounded-xl btn-primary font-semibold text-sm inline-flex items-center gap-2"
        >
          <Save className="w-4 h-4" />
          Guardar Mealie
        </button>
      </section>

      {/* 4. Display & Ambient */}
      <section className="rounded-3xl bg-white border border-stone-200/80 shadow-sm p-5 lg:p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <Monitor className="w-5 h-5 text-stone-500" />
          <h2 className="text-lg font-bold">Pantalla del iPad y Apariencia</h2>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => setTheme("light")}
            className={`min-h-[48px] px-4 rounded-2xl border font-semibold text-sm flex items-center gap-2 ${
              theme === "light"
                ? "bg-stone-900 text-white border-stone-900"
                : "bg-stone-50 dark:bg-[#0a1326] border-stone-200/80"
            }`}
          >
            <Sun className="w-4 h-4" />
            Tema Claro
          </button>
          <button
            type="button"
            onClick={() => setTheme("dark")}
            className={`min-h-[48px] px-4 rounded-2xl border font-semibold text-sm flex items-center gap-2 ${
              theme === "dark"
                ? "bg-[#B6EADA] text-[#060b19] border-[#B6EADA]"
                : "bg-stone-50 dark:bg-[#0a1326] border-stone-200/80"
            }`}
          >
            <Moon className="w-4 h-4" />
            Tema Oscuro (Deep Navy)
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center pt-2">
          <label className="flex items-center gap-2.5 min-h-[48px] text-sm font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={autoDarkEnabled}
              onChange={(e) => setAutoDarkEnabled(e.target.checked)}
              className="w-5 h-5"
            />
            Modo oscuro automático
          </label>
          <input
            type="time"
            value={autoDarkStart}
            onChange={(e) => setAutoDarkStart(e.target.value)}
            className="min-h-[48px] px-3 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80"
          />
          <input
            type="time"
            value={autoDarkEnd}
            onChange={(e) => setAutoDarkEnd(e.target.value)}
            className="min-h-[48px] px-3 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="text-sm font-medium">
            Modo Ambiente tras inactividad:
          </label>
          <select
            value={ambientMinutes}
            onChange={(e) => setAmbientMinutes(e.target.value)}
            className="min-h-[48px] px-4 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80"
          >
            <option value="0">Desactivado</option>
            <option value="5">5 minutos</option>
            <option value="10">10 minutos</option>
            <option value="15">15 minutos</option>
            <option value="30">30 minutos</option>
          </select>
        </div>

        <button
          type="button"
          onClick={() =>
            void saveSettingsPatch(
              {
                auto_dark_enabled: String(autoDarkEnabled),
                auto_dark_start: autoDarkStart,
                auto_dark_end: autoDarkEnd,
                ambient_idle_minutes: ambientMinutes,
              },
              "Preferencias de pantalla guardadas"
            )
          }
          className="min-h-[48px] px-5 rounded-xl btn-primary font-semibold text-sm inline-flex items-center gap-2"
        >
          <Save className="w-4 h-4" />
          Guardar pantalla
        </button>
      </section>

      {/* 5. Wi-Fi & 6. PIN */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="rounded-3xl bg-white border border-stone-200/80 shadow-sm p-5 lg:p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <Wifi className="w-5 h-5 text-stone-500" />
            <h2 className="text-lg font-bold">Wi-Fi de Invitados</h2>
          </div>
          <input
            type="text"
            value={wifiSsid}
            onChange={(e) => setWifiSsid(e.target.value)}
            placeholder="Nombre de red (SSID)"
            className="w-full min-h-[48px] px-4 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80"
          />
          <input
            type="text"
            value={wifiPassword}
            onChange={(e) => setWifiPassword(e.target.value)}
            placeholder="Contraseña"
            className="w-full min-h-[48px] px-4 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80"
          />
          <select
            value={wifiSecurity}
            onChange={(e) => setWifiSecurity(e.target.value)}
            className="w-full min-h-[48px] px-3 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80"
          >
            <option value="WPA">WPA / WPA2</option>
            <option value="WEP">WEP</option>
            <option value="nopass">Abierta (sin contraseña)</option>
          </select>
          <button
            type="button"
            onClick={() =>
              void saveSettingsPatch(
                {
                  wifi_ssid: wifiSsid,
                  wifi_password: wifiPassword,
                  wifi_security: wifiSecurity,
                },
                "Wi-Fi guardado"
              )
            }
            className="min-h-[48px] px-5 rounded-xl btn-primary font-semibold text-sm inline-flex items-center gap-2"
          >
            <Save className="w-4 h-4" />
            Guardar Wi-Fi
          </button>
        </section>

        <section className="rounded-3xl bg-white border border-stone-200/80 shadow-sm p-5 lg:p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <Lock className="w-5 h-5 text-stone-500" />
            <h2 className="text-lg font-bold">PIN de Ajustes (Opcional)</h2>
          </div>
          <p className="text-sm text-stone-500">
            Deja vacío para desactivar. Introduce 4 dígitos para proteger esta
            página.
          </p>
          <input
            type="password"
            inputMode="numeric"
            maxLength={4}
            value={newPin}
            onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ""))}
            placeholder="4 dígitos (ej: 1234)"
            className="w-full min-h-[48px] px-4 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 num-tabular"
          />
          <button
            type="button"
            onClick={() =>
              void saveSettingsPatch(
                { settings_pin: newPin },
                newPin ? "PIN actualizado" : "PIN desactivado"
              )
            }
            className="min-h-[48px] px-5 rounded-xl btn-primary font-semibold text-sm inline-flex items-center gap-2"
          >
            <Save className="w-4 h-4" />
            Guardar PIN
          </button>
        </section>
      </div>

      {/* 7. Optional NAS Integrations (Telegram, Home Assistant, Overseerr) */}
      <section className="rounded-3xl bg-white border border-stone-200/80 shadow-sm p-5 lg:p-6 space-y-4">
        <div>
          <h2 className="text-lg font-bold">Integraciones NAS (Opcional)</h2>
          <p className="text-xs text-stone-500">
            Conecta alertas de temporizadores por Telegram, sensores de Home Assistant y estrenos de Overseerr/Plex.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            type="password"
            value={tgToken}
            onChange={(e) => setTgToken(e.target.value)}
            placeholder="Telegram Bot Token (opcional)"
            className="min-h-[48px] px-4 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 text-sm"
          />
          <input
            type="text"
            value={tgChatId}
            onChange={(e) => setTgChatId(e.target.value)}
            placeholder="Telegram Chat ID (ej: -100...)"
            className="min-h-[48px] px-4 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 text-sm"
          />
          <input
            type="url"
            value={haUrl}
            onChange={(e) => setHaUrl(e.target.value)}
            placeholder="Home Assistant URL (ej: http://192.168.1.100:8123)"
            className="min-h-[48px] px-4 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 text-sm"
          />
          <input
            type="password"
            value={haToken}
            onChange={(e) => setHaToken(e.target.value)}
            placeholder="Home Assistant Long-Lived Token"
            className="min-h-[48px] px-4 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 text-sm"
          />
        </div>
        <input
          type="text"
          value={haEntities}
          onChange={(e) => setHaEntities(e.target.value)}
          placeholder="Entidades HA separadas por coma (ej: sensor.salon_temperatura, sensor.lavadora)"
          className="w-full min-h-[48px] px-4 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 text-sm"
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            type="url"
            value={overseerrUrl}
            onChange={(e) => setOverseerrUrl(e.target.value)}
            placeholder="Overseerr URL (ej: http://overseerr:5055)"
            className="min-h-[48px] px-4 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 text-sm"
          />
          <input
            type="password"
            value={overseerrKey}
            onChange={(e) => setOverseerrKey(e.target.value)}
            placeholder="Overseerr API Key"
            className="min-h-[48px] px-4 rounded-xl bg-stone-50 dark:bg-[#0a1326] border border-stone-200/80 text-sm"
          />
        </div>
        <button
          type="button"
          onClick={() =>
            void saveSettingsPatch(
              {
                telegram_bot_token: tgToken.trim(),
                telegram_chat_id: tgChatId.trim(),
                ha_url: haUrl.trim(),
                ha_token: haToken.trim(),
                ha_entities: haEntities.trim(),
                overseerr_url: overseerrUrl.trim(),
                overseerr_api_key: overseerrKey.trim(),
              },
              "Integraciones NAS guardadas"
            )
          }
          className="min-h-[48px] px-5 rounded-xl btn-primary font-semibold text-sm inline-flex items-center gap-2"
        >
          <Save className="w-4 h-4" />
          Guardar integraciones
        </button>
      </section>
    </div>
  );
}
