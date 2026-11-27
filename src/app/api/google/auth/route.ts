import { NextResponse } from "next/server";
import { buildGoogleAuthUrl } from "@/lib/google-tasks";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const redirectUri = `${url.origin}/api/google/callback`;
  const authUrl = await buildGoogleAuthUrl(redirectUri);

  if (!authUrl) {
    return NextResponse.json(
      { error: "Configura primero Google Client ID y Secret en Ajustes" },
      { status: 400 }
    );
  }

  return NextResponse.redirect(authUrl);
}
