import { NextResponse } from "next/server";
import { createPantryItem, listPantryItems } from "@/lib/repos/pantry";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const location = url.searchParams.get("location") || "all";
    const items = listPantryItems(location);
    return NextResponse.json(items);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Error al listar despensa" },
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

    const created = createPantryItem({
      name: body.name,
      location: body.location,
      quantity: typeof body.quantity === "number" ? body.quantity : Number(body.quantity ?? 1),
      unit: body.unit,
      expiry_date: body.expiry_date || null,
      aisle: body.aisle,
      image_url: body.image_url ?? null,
      stock_level: body.stock_level,
      notes: body.notes,
    });
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Error al añadir a despensa" },
      { status: 500 }
    );
  }
}
