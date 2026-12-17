import { NextResponse } from "next/server";
import { getAllSettings } from "@/lib/repos/settings";

export interface HomeStatusPayload {
  ha: {
    configured: boolean;
    entities: Array<{
      entity_id: string;
      name: string;
      state: string;
      unit?: string;
    }>;
  };
  overseerr: {
    configured: boolean;
    items: Array<{
      id: number;
      title: string;
      mediaType: string;
      status: string;
    }>;
  };
}

export async function GET() {
  const settings = await getAllSettings();
  const payload: HomeStatusPayload = {
    ha: { configured: false, entities: [] },
    overseerr: { configured: false, items: [] },
  };

  // 1. Optional Home Assistant
  const haUrl = (settings.ha_url || "").trim().replace(/\/$/, "");
  const haToken = (settings.ha_token || "").trim();
  const haEntitiesRaw = (settings.ha_entities || "").trim();
  if (haUrl && haToken) {
    payload.ha.configured = true;
    const wantedIds = haEntitiesRaw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (wantedIds.length > 0) {
      try {
        const res = await fetch(`${haUrl}/api/states`, {
          headers: { Authorization: `Bearer ${haToken}` },
          signal: AbortSignal.timeout(3000),
          cache: "no-store",
        });
        if (res.ok) {
          const all = (await res.json()) as Array<{
            entity_id: string;
            state: string;
            attributes?: { friendly_name?: string; unit_of_measurement?: string };
          }>;
          const byId = new Map(all.map((e) => [e.entity_id, e]));
          for (const eid of wantedIds.slice(0, 6)) {
            const match = byId.get(eid);
            if (match) {
              payload.ha.entities.push({
                entity_id: match.entity_id,
                name: match.attributes?.friendly_name || match.entity_id,
                state: match.state,
                unit: match.attributes?.unit_of_measurement,
              });
            }
          }
        }
      } catch {
        // Silent fallback
      }
    }
  }

  // 2. Optional Overseerr ("Qué vemos cenando")
  const ovUrl = (settings.overseerr_url || "").trim().replace(/\/$/, "");
  const ovKey = (settings.overseerr_api_key || "").trim();
  if (ovUrl && ovKey) {
    payload.overseerr.configured = true;
    try {
      const res = await fetch(`${ovUrl}/api/v1/request?take=5&filter=available`, {
        headers: { "X-Api-Key": ovKey },
        signal: AbortSignal.timeout(3000),
        cache: "no-store",
      });
      if (res.ok) {
        const json = (await res.json()) as {
          results?: Array<{
            id: number;
            type?: string;
            media?: { tmdbId?: number; mediaType?: string };
          }>;
        };
        if (Array.isArray(json.results)) {
          payload.overseerr.items = json.results.slice(0, 4).map((r) => ({
            id: r.id,
            title: `Disponible #${r.media?.tmdbId || r.id}`,
            mediaType: r.type || r.media?.mediaType || "movie",
            status: "Disponible en Plex",
          }));
        }
      }
    } catch {
      // Silent fallback
    }
  }

  return NextResponse.json(payload);
}
