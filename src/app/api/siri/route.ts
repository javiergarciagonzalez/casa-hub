import { NextResponse } from "next/server";
import { executeVoiceCommandSmart } from "@/lib/voice-commands";

/**
 * Endpoint universal para Atajos de "Oye Siri" (Apple Shortcuts).
 * Soporta tanto POST JSON ({ text: "..." }) como GET (/api/siri?q=...)
 * y devuelve siempre el campo `speech` listo para la acción "Leer texto con Siri".
 */
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || searchParams.get("text") || "").trim();

  if (!q) {
    return NextResponse.json(
      {
        ok: false,
        speech: "Dime qué quieres hacer en CasaHub.",
        message: "Parámetro 'q' vacío.",
      },
      { status: 400 }
    );
  }

  const result = await executeVoiceCommandSmart(q);
  return NextResponse.json(result, { status: 200 });
}

export async function POST(req: Request) {
  try {
    const contentType = req.headers.get("content-type") || "";
    let rawText = "";

    if (contentType.includes("application/json")) {
      const body = (await req.json()) as Record<string, unknown>;
      rawText =
        typeof body?.text === "string"
          ? body.text
          : typeof body?.q === "string"
            ? body.q
            : typeof body?.command === "string"
              ? body.command
              : "";
    } else {
      rawText = await req.text();
    }

    if (!rawText.trim()) {
      return NextResponse.json(
        {
          ok: false,
          speech: "No escuché ninguna orden para CasaHub.",
          message: "El campo 'text' es obligatorio.",
        },
        { status: 400 }
      );
    }

    const result = await executeVoiceCommandSmart(rawText);
    // Devolvemos 200 incluso cuando ok=false para que Atajos de iOS siempre lea `speech` sin lanzar error de red
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    const errMsg =
      error instanceof Error ? error.message : "Error al procesar comando de Siri";
    return NextResponse.json(
      {
        ok: false,
        speech: "Hubo un problema conectando con CasaHub.",
        message: errMsg,
      },
      { status: 500 }
    );
  }
}
