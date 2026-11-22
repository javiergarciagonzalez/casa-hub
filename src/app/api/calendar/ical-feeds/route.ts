import { NextResponse } from "next/server";
import { createIcalFeed, listIcalFeeds } from "@/lib/repos/calendar";

function isHttpUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

export async function GET() {
  try {
    return NextResponse.json(listIcalFeeds());
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Error al listar feeds" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (!body?.name || !body?.url || !isHttpUrl(body.url)) {
      return NextResponse.json(
        { error: "name y una URL http/https válida son obligatorios" },
        { status: 400 }
      );
    }
    const created = createIcalFeed({
      name: body.name,
      url: body.url,
      color: body.color,
      member_id: body.member_id ?? null,
    });
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Error al crear feed" },
      { status: 500 }
    );
  }
}
