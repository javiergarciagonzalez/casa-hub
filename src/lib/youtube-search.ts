export interface YoutubeVideoResult {
  videoId: string;
  title: string;
  channelTitle: string;
  durationText: string;
  thumbnail: string;
}

interface CacheEntry {
  expiresAt: number;
  items: YoutubeVideoResult[];
}

const searchCache = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 15 * 60 * 1000;

export const CURATED_KITCHEN_VIDEOS: YoutubeVideoResult[] = [
  {
    videoId: "G9kX2M6t2L4",
    title: "Tortilla de patatas jugosa paso a paso",
    channelTitle: "Cocina Tradicional",
    durationText: "10:24",
    thumbnail: "https://i.ytimg.com/vi/G9kX2M6t2L4/hqdefault.jpg",
  },
  {
    videoId: "jfKfPfyJRdk",
    title: "Lofi Hip Hop Radio · Música tranquila para cocinar",
    channelTitle: "Lofi Girl",
    durationText: "EN DIRECTO",
    thumbnail: "https://i.ytimg.com/vi/jfKfPfyJRdk/hqdefault.jpg",
  },
  {
    videoId: "Dx5qFachd3A",
    title: "Jazz suave de cafetería y bossa nova en la cocina",
    channelTitle: "Cafe Music BGM",
    durationText: "EN DIRECTO",
    thumbnail: "https://i.ytimg.com/vi/Dx5qFachd3A/hqdefault.jpg",
  },
];

export function extractYoutubeVideoId(input: string): string | null {
  const trimmed = input.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;

  try {
    const url = new URL(trimmed);
    if (url.hostname.includes("youtu.be")) {
      const id = url.pathname.replace(/^\//, "").split("/")[0];
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (url.hostname.includes("youtube.com")) {
      const v = url.searchParams.get("v");
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const parts = url.pathname.split("/").filter(Boolean);
      const embedIdx = parts.findIndex((p) => p === "embed" || p === "shorts");
      if (embedIdx >= 0 && parts[embedIdx + 1] && /^[a-zA-Z0-9_-]{11}$/.test(parts[embedIdx + 1])) {
        return parts[embedIdx + 1];
      }
    }
  } catch {
    // Not a URL
  }
  return null;
}

function parseYtInitialData(html: string): YoutubeVideoResult[] {
  const markerMatch =
    html.match(/var ytInitialData\s*=\s*(\{[\s\S]*?\});<\/script>/) ||
    html.match(/window\["ytInitialData"\]\s*=\s*(\{[\s\S]*?\});/);

  if (!markerMatch?.[1]) return [];

  try {
    const data = JSON.parse(markerMatch[1]) as Record<string, unknown>;
    const results: YoutubeVideoResult[] = [];
    const seen = new Set<string>();

    const walk = (node: unknown, depth = 0) => {
      if (!node || typeof node !== "object" || depth > 18 || results.length >= 12) return;
      if (Array.isArray(node)) {
        for (const child of node) walk(child, depth + 1);
        return;
      }

      const obj = node as Record<string, unknown>;
      if (obj.videoRenderer && typeof obj.videoRenderer === "object") {
        const vr = obj.videoRenderer as Record<string, unknown>;
        const videoId = typeof vr.videoId === "string" ? vr.videoId : "";
        if (videoId && !seen.has(videoId)) {
          const titleRuns = (vr.title as { runs?: Array<{ text?: string }> } | undefined)?.runs;
          const title =
            titleRuns?.map((r) => r.text ?? "").join("") ||
            (vr.title as { simpleText?: string } | undefined)?.simpleText ||
            "";
          const ownerRuns = (
            vr.ownerText as { runs?: Array<{ text?: string }> } | undefined
          )?.runs;
          const channelTitle = ownerRuns?.[0]?.text || "YouTube";
          const durationText =
            (vr.lengthText as { simpleText?: string } | undefined)?.simpleText || "EN DIRECTO";

          if (title) {
            seen.add(videoId);
            results.push({
              videoId,
              title,
              channelTitle,
              durationText,
              thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
            });
          }
        }
        return;
      }

      for (const val of Object.values(obj)) {
        walk(val, depth + 1);
        if (results.length >= 12) break;
      }
    };

    walk(data);
    return results;
  } catch {
    return [];
  }
}

export async function searchYoutubeVideos(query: string): Promise<YoutubeVideoResult[]> {
  const cleanQuery = query.trim();
  if (!cleanQuery) return CURATED_KITCHEN_VIDEOS;

  const directId = extractYoutubeVideoId(cleanQuery);
  if (directId) {
    return [
      {
        videoId: directId,
        title: "Vídeo de YouTube seleccionado",
        channelTitle: "YouTube",
        durationText: "",
        thumbnail: `https://i.ytimg.com/vi/${directId}/hqdefault.jpg`,
      },
    ];
  }

  const cacheKey = cleanQuery.toLowerCase();
  const cached = searchCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.items;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6500);

  try {
    const apiKey = process.env.YOUTUBE_API_KEY;
    if (apiKey) {
      const apiUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=8&regionCode=ES&relevanceLanguage=es&q=${encodeURIComponent(
        cleanQuery
      )}&key=${encodeURIComponent(apiKey)}`;
      const apiRes = await fetch(apiUrl, { signal: controller.signal });
      if (apiRes.ok) {
        const json = (await apiRes.json()) as {
          items?: Array<{
            id?: { videoId?: string };
            snippet?: { title?: string; channelTitle?: string };
          }>;
        };
        const mapped = (json.items ?? [])
          .filter((i) => i.id?.videoId && i.snippet?.title)
          .map((i) => ({
            videoId: i.id!.videoId!,
            title: i.snippet!.title!,
            channelTitle: i.snippet!.channelTitle || "YouTube",
            durationText: "Vídeo",
            thumbnail: `https://i.ytimg.com/vi/${i.id!.videoId!}/hqdefault.jpg`,
          }));
        if (mapped.length > 0) {
          searchCache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, items: mapped });
          return mapped;
        }
      }
    }

    const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(
      cleanQuery
    )}&hl=es&gl=ES`;
    const res = await fetch(searchUrl, {
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        "Accept-Language": "es-ES,es;q=0.9",
      },
    });

    if (!res.ok) return [];
    const html = await res.text();
    const parsed = parseYtInitialData(html);
    if (parsed.length > 0) {
      searchCache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, items: parsed });
    }
    return parsed;
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}
