import { NextResponse } from "next/server";
import { createNote, listNotes } from "@/lib/repos/notes";

export async function GET() {
  try {
    return NextResponse.json(listNotes());
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Error al listar notas" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (!body?.title || typeof body.title !== "string" || !body.title.trim()) {
      return NextResponse.json(
        { error: "El título de la nota es obligatorio" },
        { status: 400 }
      );
    }

    const created = createNote({
      title: body.title,
      content: body.content ?? "",
      color: body.color,
      is_pinned: body.is_pinned,
      drawing_data: body.drawing_data ?? null,
      author_member_id: body.author_member_id ?? null,
    });
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Error al crear nota" },
      { status: 500 }
    );
  }
}
