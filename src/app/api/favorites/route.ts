import { NextResponse } from "next/server";
import {
  deleteFavoriteProduct,
  listFavoriteProducts,
  updateFavoriteProductAisle,
  upsertFavoriteProduct,
} from "@/lib/repos/favorites";

export async function GET() {
  try {
    return NextResponse.json(listFavoriteProducts());
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Error al listar habituales" },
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

    const saved = upsertFavoriteProduct({
      name: body.name,
      aisle: body.aisle,
      image_url: body.image_url ?? null,
      source: body.source || "manual",
    });
    return NextResponse.json(saved, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Error al guardar habitual" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const id = Number(body?.id);
    const aisle = typeof body?.aisle === "string" ? body.aisle.trim() : "";
    if (!Number.isFinite(id) || id <= 0 || !aisle) {
      return NextResponse.json(
        { error: "ID y categoría son obligatorios" },
        { status: 400 }
      );
    }
    const updated = updateFavoriteProductAisle(id, aisle);
    if (!updated) {
      return NextResponse.json({ error: "No encontrado" }, { status: 404 });
    }
    return NextResponse.json(updated);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Error al actualizar categoría" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  try {
    const url = new URL(req.url);
    const id = Number(url.searchParams.get("id"));
    if (!Number.isFinite(id) || id <= 0) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }
    const deleted = deleteFavoriteProduct(id);
    if (!deleted) {
      return NextResponse.json({ error: "No encontrado" }, { status: 404 });
    }
    return NextResponse.json({ deleted: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Error al eliminar" },
      { status: 500 }
    );
  }
}
