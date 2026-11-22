import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    app: "casa-hub",
    timestamp: new Date().toISOString(),
  });
}
