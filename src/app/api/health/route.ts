import { NextResponse } from "next/server";
import { getSqlite } from "@/db";

export async function GET() {
  try {
    const sqlite = getSqlite();
    sqlite.prepare("SELECT 1").get();
    return NextResponse.json({
      status: "ok",
      app: "casa-hub",
      db: "connected",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    return NextResponse.json(
      {
        status: "error",
        db: "disconnected",
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
