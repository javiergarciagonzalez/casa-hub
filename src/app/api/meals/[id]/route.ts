import { NextResponse } from "next/server";
import { deleteMealPlan } from "@/lib/repos/meals";

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const numId = Number(id);
    if (!Number.isInteger(numId) || numId <= 0) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }
    const deleted = deleteMealPlan(numId);
    if (!deleted) {
      return NextResponse.json({ error: "Comida no encontrada" }, { status: 404 });
    }
    return NextResponse.json({ deleted: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Error al eliminar comida" },
      { status: 500 }
    );
  }
}
