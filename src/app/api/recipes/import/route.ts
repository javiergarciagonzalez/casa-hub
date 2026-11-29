import { NextResponse } from "next/server";
import {
  importAndSaveRecipeFromUrl,
  importRecipeDraftFromUrl,
} from "@/lib/recipe-url-service";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const url = (searchParams.get("url") || "").trim();
    const save = searchParams.get("save") !== "0";

    if (!url) {
      return NextResponse.json(
        { error: "Falta el parámetro ?url=..." },
        { status: 400 }
      );
    }

    if (save) {
      const result = await importAndSaveRecipeFromUrl(url);
      if (!result.ok) {
        return NextResponse.json({ error: result.error }, { status: result.status });
      }
      return NextResponse.json(
        {
          ok: true,
          saved: result.recipe,
          recipe: result.recipe,
          alreadyExisted: result.alreadyExisted,
          source: result.source,
        },
        { status: result.alreadyExisted ? 200 : 201 }
      );
    }

    const draftResult = await importRecipeDraftFromUrl(url);
    if (!draftResult.ok) {
      return NextResponse.json(
        { error: draftResult.error },
        { status: draftResult.status }
      );
    }
    return NextResponse.json(draftResult.draft);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Error al importar la receta",
      },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const url = typeof body?.url === "string" ? body.url.trim() : "";
    const save = Boolean(body?.save);

    if (save) {
      const result = await importAndSaveRecipeFromUrl(url);
      if (!result.ok) {
        return NextResponse.json({ error: result.error }, { status: result.status });
      }
      return NextResponse.json(
        {
          ok: true,
          saved: result.recipe,
          recipe: result.recipe,
          alreadyExisted: result.alreadyExisted,
          source: result.source,
        },
        { status: result.alreadyExisted ? 200 : 201 }
      );
    }

    const result = await importRecipeDraftFromUrl(url);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json(result.draft);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Error al importar la receta",
      },
      { status: 500 }
    );
  }
}
