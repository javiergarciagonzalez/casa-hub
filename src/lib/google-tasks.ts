import { getAllSettings, upsertSettings } from "@/lib/repos/settings";

export interface GoogleTaskDTO {
  id: string;
  taskListId: string;
  taskListTitle: string;
  title: string;
  notes?: string;
  due?: string | null;
  status: "needsAction" | "completed";
  completedAt?: string | null;
}

export async function getGoogleConnectionStatus(): Promise<{
  configured: boolean;
  connected: boolean;
}> {
  const s = await getAllSettings();
  const configured = Boolean(s.google_client_id && s.google_client_secret);
  const connected = Boolean(configured && s.google_refresh_token);
  return { configured, connected };
}

export async function buildGoogleAuthUrl(redirectUri: string): Promise<string | null> {
  const s = await getAllSettings();
  if (!s.google_client_id) return null;

  const params = new URLSearchParams({
    client_id: s.google_client_id,
    redirect_uri: redirectUri,
    response_type: "code",
    access_type: "offline",
    prompt: "consent",
    scope: [
      "https://www.googleapis.com/auth/tasks",
      "https://www.googleapis.com/auth/calendar.events",
    ].join(" "),
  });

  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export async function exchangeGoogleCode(
  code: string,
  redirectUri: string
): Promise<{ ok: boolean; error?: string }> {
  const s = await getAllSettings();
  if (!s.google_client_id || !s.google_client_secret) {
    return { ok: false, error: "Faltan Client ID o Client Secret" };
  }

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: s.google_client_id,
      client_secret: s.google_client_secret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });

  const data = (await res.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    error_description?: string;
  };

  if (!res.ok || !data.access_token) {
    return { ok: false, error: data.error_description || "Error OAuth de Google" };
  }

  const patch: Record<string, string> = {
    google_access_token: data.access_token,
    google_token_expiry: String(
      Date.now() + (data.expires_in ?? 3600) * 1000 - 60_000
    ),
  };
  if (data.refresh_token) {
    patch.google_refresh_token = data.refresh_token;
  }
  await upsertSettings(patch);
  return { ok: true };
}

export async function getValidAccessToken(): Promise<string | null> {
  const s = await getAllSettings();
  if (!s.google_client_id || !s.google_client_secret || !s.google_refresh_token) {
    return null;
  }

  const expiry = Number(s.google_token_expiry || "0");
  if (s.google_access_token && expiry > Date.now()) {
    return s.google_access_token;
  }

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: s.google_client_id,
      client_secret: s.google_client_secret,
      refresh_token: s.google_refresh_token,
      grant_type: "refresh_token",
    }),
  });

  if (!res.ok) return null;
  const data = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!data.access_token) return null;

  await upsertSettings({
    google_access_token: data.access_token,
    google_token_expiry: String(
      Date.now() + (data.expires_in ?? 3600) * 1000 - 60_000
    ),
  });
  return data.access_token;
}

export async function listGoogleTasks(): Promise<{
  connected: boolean;
  tasks: GoogleTaskDTO[];
  taskLists: Array<{ id: string; title: string }>;
}> {
  const token = await getValidAccessToken();
  if (!token) {
    return { connected: false, tasks: [], taskLists: [] };
  }

  try {
    const listsRes = await fetch(
      "https://tasks.googleapis.com/tasks/v1/users/@me/lists?maxResults=10",
      { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }
    );
    if (!listsRes.ok) {
      return { connected: true, tasks: [], taskLists: [] };
    }
    const listsJson = (await listsRes.json()) as {
      items?: Array<{ id: string; title: string }>;
    };
    const taskLists = listsJson.items ?? [];

    const allTasks: GoogleTaskDTO[] = [];
    for (const list of taskLists.slice(0, 5)) {
      const tasksRes = await fetch(
        `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(
          list.id
        )}/tasks?showCompleted=true&showHidden=false&maxResults=50`,
        { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }
      );
      if (!tasksRes.ok) continue;
      const tasksJson = (await tasksRes.json()) as {
        items?: Array<{
          id: string;
          title?: string;
          notes?: string;
          due?: string;
          status?: "needsAction" | "completed";
          completed?: string;
        }>;
      };
      for (const t of tasksJson.items ?? []) {
        if (!t.title?.trim()) continue;
        allTasks.push({
          id: t.id,
          taskListId: list.id,
          taskListTitle: list.title,
          title: t.title.trim(),
          notes: t.notes,
          due: t.due ? t.due.slice(0, 10) : null,
          status: t.status === "completed" ? "completed" : "needsAction",
          completedAt: t.completed ?? null,
        });
      }
    }

    return { connected: true, tasks: allTasks, taskLists };
  } catch {
    return { connected: true, tasks: [], taskLists: [] };
  }
}

export async function toggleGoogleTaskStatus(
  taskListId: string,
  taskId: string,
  completed: boolean
): Promise<boolean> {
  const token = await getValidAccessToken();
  if (!token) return false;

  const res = await fetch(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(
      taskListId
    )}/tasks/${encodeURIComponent(taskId)}`,
    {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        status: completed ? "completed" : "needsAction",
        completed: completed ? new Date().toISOString() : null,
      }),
    }
  );
  return res.ok;
}

export async function createGoogleTask(
  title: string,
  taskListId = "@default",
  dueDate?: string | null
): Promise<boolean> {
  const token = await getValidAccessToken();
  if (!token) return false;

  const body: Record<string, unknown> = { title: title.trim() };
  if (dueDate) {
    body.due = `${dueDate}T00:00:00.000Z`;
  }

  const res = await fetch(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(
      taskListId
    )}/tasks`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    }
  );
  return res.ok;
}
