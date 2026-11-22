import { NextResponse } from "next/server";
import { toggleChoreToday } from "@/lib/repos/chores";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const numId = Number(id);
    if (!Number.isInteger(numId) || numId <= 0) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }

    let memberId: number | null = null;
    try {
      const body = await req.json();
      if (typeof body?.memberId === "number") {
        memberId = body.memberId;
      }
    } catch {
      // Optional body
    }

    const updated = toggleChoreToday(numId, memberId);
    if (!updated) {
      return NextResponse.json({ error: "Tarea no encontrada" }, { status: 404 });
    }
    return NextResponse.json(updated);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Error al marcar tarea" },
      { status: 500 }
    );
  }
}
