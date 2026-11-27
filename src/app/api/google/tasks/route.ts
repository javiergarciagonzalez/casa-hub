import { NextResponse } from "next/server";
import { createGoogleTask, listGoogleTasks } from "@/lib/google-tasks";

export async function GET() {
  const data = await listGoogleTasks();
  return NextResponse.json(data);
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const title = typeof body?.title === "string" ? body.title.trim() : "";
    const taskListId =
      typeof body?.taskListId === "string" && body.taskListId.trim()
        ? body.taskListId.trim()
        : "@default";
    const due = typeof body?.due === "string" ? body.due : null;

    if (!title) {
      return NextResponse.json(
        { error: "El título de la tarea es obligatorio" },
        { status: 400 }
      );
    }

    const ok = await createGoogleTask(title, taskListId, due);
    return NextResponse.json({ ok }, { status: ok ? 201 : 400 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Error creando tarea" },
      { status: 500 }
    );
  }
}
