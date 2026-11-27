import { NextResponse } from "next/server";
import { toggleGoogleTaskStatus } from "@/lib/google-tasks";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const taskListId =
      typeof body?.taskListId === "string" ? body.taskListId : "@default";
    const completed = Boolean(body?.completed);

    const ok = await toggleGoogleTaskStatus(taskListId, id, completed);
    return NextResponse.json({ ok }, { status: ok ? 200 : 400 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Error actualizando tarea" },
      { status: 500 }
    );
  }
}
