import { NextResponse } from "next/server";
import {
  extractProductsFromOrderText,
  upsertFavoriteProduct,
} from "@/lib/repos/favorites";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const rawText = typeof body?.text === "string" ? body.text.trim() : "";
    const source = typeof body?.source === "string" ? body.source : "carrefour";

    if (rawText.length < 3) {
      return NextResponse.json(
        { error: "Pega el texto del pedido o lista de productos" },
        { status: 400 }
      );
    }

    const names = await extractProductsFromOrderText(rawText);
    const saved = names.map((name) =>
      upsertFavoriteProduct({
        name,
        source,
      })
    );

    return NextResponse.json({
      importedCount: saved.length,
      products: saved,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Error al importar pedido" },
      { status: 500 }
    );
  }
}
