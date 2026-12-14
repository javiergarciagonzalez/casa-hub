import { NextResponse } from "next/server";
import {
  createLocalEvent,
  listUnifiedCalendarEvents,
  resolveDefaultGoogleCalendarId,
  updateLocalEvent,
} from "@/lib/repos/calendar";
import { createGoogleCalendarEvent } from "@/lib/google-calendar";
import { getTodayIsoDate } from "@/lib/formatters";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const today = getTodayIsoDate();
    const start = url.searchParams.get("start") || today;
    const end = url.searchParams.get("end") || today;
    const memberIdParam = url.searchParams.get("memberId");
    const memberId = memberIdParam ? Number(memberIdParam) : null;
    const forceRefresh = url.searchParams.get("refresh") === "1";

    const events = await listUnifiedCalendarEvents(
      start,
      end,
      Number.isInteger(memberId) && memberId! > 0 ? memberId : null,
      undefined,
      forceRefresh
    );
    return NextResponse.json(events);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Error al cargar agenda" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (!body?.title || !body?.start_at) {
      return NextResponse.json(
        { error: "title y start_at son obligatorios" },
        { status: 400 }
      );
    }

    const created = createLocalEvent({
      title: body.title,
      start_at: body.start_at,
      end_at: body.end_at ?? null,
      all_day: body.all_day,
      member_id: body.member_id ?? null,
      location: body.location ?? null,
      notes: body.notes ?? null,
    });

    const targetCalendarId = resolveDefaultGoogleCalendarId();
    const googleSync = await createGoogleCalendarEvent(
      {
        title: created.title,
        start_at: created.start_at,
        end_at: created.end_at,
        all_day: created.all_day,
        location: created.location,
        notes: created.notes,
      },
      targetCalendarId
    );

    const finalRecord =
      googleSync.ok && googleSync.googleEventId
        ? updateLocalEvent(created.id, {
            google_event_id: googleSync.googleEventId,
          }) ?? created
        : created;

    return NextResponse.json(
      { ...finalRecord, google_sync: googleSync },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Error al crear evento" },
      { status: 500 }
    );
  }
}
