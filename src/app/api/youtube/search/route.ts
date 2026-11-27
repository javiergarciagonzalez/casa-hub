import { NextResponse } from "next/server";
import { CURATED_KITCHEN_VIDEOS, searchYoutubeVideos } from "@/lib/youtube-search";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim();

  if (!q) {
    return NextResponse.json({ results: CURATED_KITCHEN_VIDEOS });
  }

  const results = await searchYoutubeVideos(q);
  return NextResponse.json({ results });
}
