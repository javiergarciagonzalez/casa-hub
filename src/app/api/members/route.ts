import { NextResponse } from "next/server";
import { createMember, listMembers } from "@/lib/repos/members";

export async function GET() {
  try {
    const items = listMembers();
    return NextResponse.json(items);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Error al listar miembros" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (!body?.name || typeof body.name !== "string" || !body.name.trim()) {
      return NextResponse.json({ error: "El nombre es obligatorio" }, { status: 400 });
    }
    const created = createMember({
      name: body.name,
      avatar_emoji: body.avatar_emoji,
      color: body.color,
      is_pet: body.is_pet,
      sort_order: typeof body.sort_order === "number" ? body.sort_order : 0,
    });
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Error al crear miembro" },
      { status: 500 }
    );
  }
}
