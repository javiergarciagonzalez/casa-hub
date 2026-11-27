import { NextResponse } from "next/server";
import { exchangeGoogleCode } from "@/lib/google-tasks";
import { getPublicOrigin } from "@/lib/request-origin";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const origin = getPublicOrigin(req);
  const code = url.searchParams.get("code");
  if (!code) {
    return NextResponse.redirect(`${origin}/settings?google=error`);
  }

  const redirectUri = `${origin}/api/google/callback`;
  const res = await exchangeGoogleCode(code, redirectUri);
  return NextResponse.redirect(
    `${origin}/settings?google=${res.ok ? "ok" : "error"}`
  );
}
