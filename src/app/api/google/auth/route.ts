import { NextResponse } from "next/server";
import { buildGoogleAuthUrl } from "@/lib/google-tasks";
import { getPublicOrigin } from "@/lib/request-origin";

export async function GET(req: Request) {
  const origin = getPublicOrigin(req);
  const redirectUri = `${origin}/api/google/callback`;
  const authUrl = await buildGoogleAuthUrl(redirectUri);

  if (!authUrl) {
    return NextResponse.json(
      { error: "Configura primero Google Client ID y Secret en Ajustes" },
      { status: 400 }
    );
  }

  return NextResponse.redirect(authUrl);
}
