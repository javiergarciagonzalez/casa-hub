import { NextResponse } from "next/server";
import {
  deleteLocalEvent,
  getLocalEventById,
  resolveDefaultGoogleCalendarId,
  updateLocalEvent,
} from "@/lib/repos/calendar";
import {
  deleteGoogleCalendarEvent,
  updateGoogleCalendarEvent,
} from "@/lib/google-calendar";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const numId = Number(id);
    if (!Number.isInteger(numId) || numId <= 0) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }
    const body = await req.json();
    if (body?.title !== undefined && !String(body.title).trim()) {
      return NextResponse.json(
        { error: "title no puede estar vacío" },
        { status: 400 }
      );
    }
    if (body?.start_at !== undefined && !String(body.start_at).trim()) {
      return NextResponse.json(
        { error: "start_at no puede estar vacío" },
        { status: 400 }
      );
    }

    const updated = updateLocalEvent(numId, {
      ...(body?.title !== undefined ? { title: String(body.title) } : {}),
      ...(body?.start_at !== undefined ? { start_at: String(body.start_at) } : {}),
      ...(body?.end_at !== undefined ? { end_at: body.end_at ?? null } : {}),
      ...(body?.all_day !== undefined ? { all_day: body.all_day } : {}),
      ...(body?.member_id !== undefined ? { member_id: body.member_id ?? null } : {}),
      ...(body?.location !== undefined ? { location: body.location ?? null } : {}),
      ...(body?.notes !== undefined ? { notes: body.notes ?? null } : {}),
    });
    if (!updated) {
      return NextResponse.json({ error: "Evento no encontrado" }, { status: 404 });
    }

    const targetCalendarId = resolveDefaultGoogleCalendarId();
    const googleSync = updated.google_event_id
      ? await updateGoogleCalendarEvent(
          updated.google_event_id,
          {
            title: updated.title,
            start_at: updated.start_at,
            end_at: updated.end_at,
            all_day: updated.all_day,
            location: updated.location,
            notes: updated.notes,
          },
          targetCalendarId
        )
      : { ok: false, skipped: true };

    return NextResponse.json({ ...updated, google_sync: googleSync });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Error al actualizar evento" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const numId = Number(id);
    if (!Number.isInteger(numId) || numId <= 0) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }
    const existing = getLocalEventById(numId);
    if (!existing) {
      return NextResponse.json({ error: "Evento no encontrado" }, { status: 404 });
    }
    const deleted = deleteLocalEvent(numId);
    if (!deleted) {
      return NextResponse.json({ error: "Evento no encontrado" }, { status: 404 });
    }
    let googleDeleted: boolean | null = null;
    if (existing.google_event_id) {
      googleDeleted = await deleteGoogleCalendarEvent(
        existing.google_event_id,
        resolveDefaultGoogleCalendarId()
      );
    }
    return NextResponse.json({ deleted: true, google_deleted: googleDeleted });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Error al eliminar evento" },
      { status: 500 }
    );
  }
}
