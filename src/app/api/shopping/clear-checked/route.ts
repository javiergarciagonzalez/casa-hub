import { NextResponse } from "next/server";
import { clearCheckedShoppingItems } from "@/lib/repos/shopping";

export async function POST() {
  try {
    const clearedCount = clearCheckedShoppingItems();
    return NextResponse.json({ clearedCount });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Error al limpiar comprados" },
      { status: 500 }
    );
  }
}
