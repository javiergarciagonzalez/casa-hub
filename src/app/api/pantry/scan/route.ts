import { NextResponse } from "next/server";

const AGY_VISION_URL = process.env.AGY_VISION_URL || "http://172.25.0.1:3085";
const AGY_VISION_API_KEY = process.env.AGY_VISION_API_KEY || "";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (!body?.imageBase64 || typeof body.imageBase64 !== "string") {
      return NextResponse.json(
        { error: "Falta la imagen para analizar" },
        { status: 400 }
      );
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 95_000);

    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (AGY_VISION_API_KEY) {
        headers["X-API-Key"] = AGY_VISION_API_KEY;
      }

      const upstream = await fetch(`${AGY_VISION_URL.replace(/\/$/, "")}/scan`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          imageBase64: body.imageBase64,
          mimeType: body.mimeType || "image/jpeg",
          locationHint: body.locationHint || "fridge",
          description: typeof body.description === "string" ? body.description.slice(0, 300) : "",
        }),
        signal: controller.signal,
      });

      const data = await upstream.json().catch(() => ({}));
      if (!upstream.ok) {
        return NextResponse.json(
          { error: data?.error || "El servicio de visión devolvió un error" },
          { status: upstream.status }
        );
      }

      return NextResponse.json(data);
    } finally {
      clearTimeout(timeout);
    }
  } catch (error) {
    const isAbort = error instanceof Error && error.name === "AbortError";
    return NextResponse.json(
      {
        error: isAbort
          ? "Tiempo de espera agotado analizando la foto"
          : error instanceof Error
            ? error.message
            : "Error al conectar con el servicio de visión",
      },
      { status: isAbort ? 504 : 500 }
    );
  }
}
