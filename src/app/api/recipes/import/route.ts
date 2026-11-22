import { NextResponse } from "next/server";
import { extractRecipeFromHtml, isSafePublicHttpUrl } from "@/lib/recipe-importer";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const url = typeof body?.url === "string" ? body.url.trim() : "";
    if (!url || !isSafePublicHttpUrl(url)) {
      return NextResponse.json(
        { error: "URL inválida. Debe empezar por http:// o https:// pública." },
        { status: 400 }
      );
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    try {
      const res = await fetch(url, {
        signal: controller.signal,
        headers: {
          "User-Agent":
            "Mozilla/5.0 (compatible; CasaHubBot/1.0; +http://localhost)",
          Accept: "text/html,application/xhtml+xml",
        },
      });
      if (!res.ok) {
        return NextResponse.json(
          { error: `No se pudo descargar la página (HTTP ${res.status})` },
          { status: 400 }
        );
      }

      const html = await res.text();
      const draft = extractRecipeFromHtml(html, url);
      if (!draft) {
        return NextResponse.json(
          { error: "No se encontraron datos estructurados de receta (JSON-LD) en esa URL." },
          { status: 404 }
        );
      }

      return NextResponse.json(draft);
    } finally {
      clearTimeout(timeout);
    }
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Error al importar la receta",
      },
      { status: 500 }
    );
  }
}
