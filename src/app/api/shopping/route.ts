import { NextResponse } from "next/server";
import {
  addOrReactivateShoppingItem,
  listShoppingItems,
} from "@/lib/repos/shopping";

export async function GET() {
  try {
    const data = listShoppingItems();
    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Error al listar compra" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (!body?.name || typeof body.name !== "string" || !body.name.trim()) {
      return NextResponse.json(
        { error: "El nombre del producto es obligatorio" },
        { status: 400 }
      );
    }

    const item = addOrReactivateShoppingItem({
      name: body.name,
      quantity: body.quantity,
      aisle: body.aisle,
      is_staple: body.is_staple,
      added_by_member_id: body.added_by_member_id,
      image_url: body.image_url ?? null,
      notes: body.notes,
    });

    return NextResponse.json(item, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Error al añadir producto" },
      { status: 500 }
    );
  }
}
