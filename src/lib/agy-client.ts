export interface AgyAnalyzeOptions<T> {
  prompt: string;
  jsonSchema?: Record<string, unknown>;
  model?: string;
  timeoutMs?: number;
}

export async function callAgyAnalyze<T = unknown>(
  options: AgyAnalyzeOptions<T>
): Promise<{ ok: true; data: T; model?: string } | { ok: false; error: string }> {
  const baseUrl = (process.env.AGY_VISION_URL || "http://172.25.0.1:3085").replace(
    /\/$/,
    ""
  );
  const apiKey = process.env.AGY_VISION_API_KEY || "";

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 60_000);

  try {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (apiKey) {
      headers["X-API-Key"] = apiKey;
    }

    const res = await fetch(`${baseUrl}/analyze`, {
      method: "POST",
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        prompt: options.prompt,
        jsonSchema: options.jsonSchema,
        model: options.model,
      }),
    });

    const json = (await res.json().catch(() => ({}))) as {
      structured_output?: T;
      response?: string;
      model?: string;
      error?: string;
    };

    if (!res.ok) {
      return {
        ok: false,
        error: json?.error || `AGY respondió con estado ${res.status}`,
      };
    }

    if (json.structured_output !== null && json.structured_output !== undefined) {
      return { ok: true, data: json.structured_output, model: json.model };
    }

    if (typeof json.response === "string" && json.response.trim()) {
      try {
        const parsed = JSON.parse(json.response.trim()) as T;
        return { ok: true, data: parsed, model: json.model };
      } catch {
        return { ok: true, data: json.response as unknown as T, model: json.model };
      }
    }

    return { ok: false, error: "Respuesta vacía de AGY" };
  } catch (error) {
    const isAbort = error instanceof Error && error.name === "AbortError";
    return {
      ok: false,
      error: isAbort
        ? "Tiempo de espera agotado conectando con AGY"
        : error instanceof Error
          ? error.message
          : "Error conectando con AGY",
    };
  } finally {
    clearTimeout(timer);
  }
}
