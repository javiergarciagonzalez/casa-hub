import { NextResponse } from "next/server";
import {
  deleteGoogleCalendarEvent,
  updateGoogleCalendarEvent,
} from "@/lib/google-calendar";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ eventId: string }> }
) {
  try {
    const { eventId } = await context.params;
    const cleanId = decodeURIComponent(eventId).trim();
    if (!cleanId) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }

    const body = (await req.json()) as {
      calendar_id?: string;
      title?: string;
      start_at?: string;
      end_at?: string | null;
      all_day?: boolean | number;
      location?: string | null;
      notes?: string | null;
    };

    if (!body?.title?.trim() || !body?.start_at?.trim()) {
      return NextResponse.json(
        { error: "title y start_at son obligatorios" },
        { status: 400 }
      );
    }

    const calendarId = body.calendar_id?.trim() || "primary";
    const result = await updateGoogleCalendarEvent(
      cleanId,
      {
        title: body.title.trim(),
        start_at: body.start_at.trim(),
        end_at: body.end_at ?? null,
        all_day: body.all_day,
        location: body.location ?? null,
        notes: body.notes ?? null,
      },
      calendarId
    );

    if (!result.ok) {
      return NextResponse.json(
        {
          error: result.skipped
            ? "Google Calendar no conectado"
            : result.error || "Error al actualizar en Google Calendar",
        },
        { status: result.skipped ? 401 : 502 }
      );
    }

    return NextResponse.json({ ok: true, google_sync: result });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Error al actualizar evento de Google",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ eventId: string }> }
) {
  try {
    const { eventId } = await context.params;
    const cleanId = decodeURIComponent(eventId).trim();
    if (!cleanId) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }

    const url = new URL(req.url);
    const calendarId = url.searchParams.get("calendarId")?.trim() || "primary";

    const deleted = await deleteGoogleCalendarEvent(cleanId, calendarId);
    if (!deleted) {
      return NextResponse.json(
        { error: "No se pudo eliminar el evento en Google Calendar" },
        { status: 502 }
      );
    }

    return NextResponse.json({ deleted: true, google_deleted: true });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Error al eliminar evento de Google",
      },
      { status: 500 }
    );
  }
}
