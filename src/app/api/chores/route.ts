import { NextResponse } from "next/server";
import { createChore, listChores } from "@/lib/repos/chores";

export async function GET() {
  try {
    return NextResponse.json(listChores());
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Error al listar tareas" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (!body?.title || typeof body.title !== "string" || !body.title.trim()) {
      return NextResponse.json(
        { error: "El título de la tarea es obligatorio" },
        { status: 400 }
      );
    }

    const created = createChore({
      title: body.title,
      category: body.category,
      assigned_member_id: body.assigned_member_id ?? null,
      frequency_days: body.frequency_days ?? 1,
      icon: body.icon,
      sort_order: typeof body.sort_order === "number" ? body.sort_order : 0,
    });
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Error al crear tarea" },
      { status: 500 }
    );
  }
}
