import { NextResponse } from "next/server";
import { exchangeGoogleCode } from "@/lib/google-tasks";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  if (!code) {
    return NextResponse.redirect(`${url.origin}/settings?google=error`);
  }

  const redirectUri = `${url.origin}/api/google/callback`;
  const res = await exchangeGoogleCode(code, redirectUri);
  return NextResponse.redirect(
    `${url.origin}/settings?google=${res.ok ? "ok" : "error"}`
  );
}
