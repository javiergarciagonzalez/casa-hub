import { NextResponse } from "next/server";
import { executeVoiceCommandSmart } from "@/lib/voice-commands";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const rawText =
      typeof body?.text === "string"
        ? body.text
        : typeof body?.command === "string"
          ? body.command
          : "";

    if (!rawText.trim()) {
      return NextResponse.json(
        { ok: false, error: "El campo 'text' es obligatorio" },
        { status: 400 }
      );
    }

    const result = await executeVoiceCommandSmart(rawText);
    return NextResponse.json(result, { status: result.ok ? 200 : 422 });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Error al procesar comando",
      },
      { status: 500 }
    );
  }
}
