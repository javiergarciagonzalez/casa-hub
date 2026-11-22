import { NextResponse } from "next/server";
import { getAllSettings, upsertSettings } from "@/lib/repos/settings";

export async function GET() {
  try {
    const data = await getAllSettings();
    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Error al leer ajustes" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { error: "El cuerpo debe ser un objeto JSON clave/valor" },
        { status: 400 }
      );
    }

    const sanitized: Record<string, string> = {};
    for (const [k, v] of Object.entries(body)) {
      if (typeof k === "string" && k.trim().length > 0 && v !== undefined && v !== null) {
        sanitized[k.trim()] = typeof v === "string" ? v : JSON.stringify(v);
      }
    }

    const updated = await upsertSettings(sanitized);
    return NextResponse.json(updated);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Error al actualizar ajustes" },
      { status: 500 }
    );
  }
}
