import { NextResponse } from "next/server";
import { getIcalFeedById, hideIcalEvent } from "@/lib/repos/calendar";
import { deleteGoogleCalendarEvent } from "@/lib/google-calendar";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { feed_id?: unknown; uid?: unknown };
    const feedId = Number(body?.feed_id);
    const uid = typeof body?.uid === "string" ? body.uid.trim() : "";

    if (!Number.isInteger(feedId) || feedId <= 0 || !uid) {
      return NextResponse.json(
        { error: "feed_id y uid son obligatorios" },
        { status: 400 }
      );
    }

    const feed = getIcalFeedById(feedId);
    if (!feed) {
      return NextResponse.json(
        { error: "Calendario externo no encontrado" },
        { status: 404 }
      );
    }

    hideIcalEvent(feedId, uid);

    let googleDeleted: boolean | null = null;
    const looksLikeGoogle =
      feed.url.includes("calendar.google.com") ||
      uid.toLowerCase().endsWith("@google.com");

    if (looksLikeGoogle) {
      const googleEventId = uid.replace(/@google\.com$/i, "");
      if (googleEventId) {
        googleDeleted = await deleteGoogleCalendarEvent(googleEventId);
      }
    }

    return NextResponse.json({
      deleted: true,
      google_deleted: googleDeleted,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Error al eliminar evento externo",
      },
      { status: 500 }
    );
  }
}
