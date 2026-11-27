import { NextResponse } from "next/server";
import { getMealieConfig } from "@/lib/mealie";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const id = (searchParams.get("id") || "").trim();
  if (!id) {
    return new NextResponse("Missing id", { status: 400 });
  }

  const cfg = await getMealieConfig();
  if (!cfg) {
    return new NextResponse("Mealie not configured", { status: 404 });
  }

  try {
    const res = await fetch(
      `${cfg.url}/api/media/recipes/${encodeURIComponent(id)}/images/min-original.webp`,
      { headers: { Authorization: `Bearer ${cfg.token}` } }
    );
    if (!res.ok) {
      return new NextResponse("Not found", { status: 404 });
    }

    const buf = await res.arrayBuffer();
    return new NextResponse(buf, {
      headers: {
        "Content-Type": res.headers.get("content-type") || "image/webp",
        "Cache-Control": "public, max-age=86400",
      },
    });
  } catch {
    return new NextResponse("Error fetching image", { status: 502 });
  }
}
