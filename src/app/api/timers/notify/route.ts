import { NextResponse } from "next/server";
import { getAllSettings } from "@/lib/repos/settings";

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      label?: string;
    };
    const label = (body.label || "Temporizador de cocina").trim();
    const settings = await getAllSettings();

    const tgToken = (settings.telegram_bot_token || process.env.TELEGRAM_BOT_TOKEN || "").trim();
    const tgChatId = (settings.telegram_chat_id || process.env.TELEGRAM_CHAT_ID || "").trim();

    let telegramSent = false;
    if (tgToken && tgChatId) {
      try {
        const tgRes = await fetch(
          `https://api.telegram.org/bot${tgToken}/sendMessage`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: AbortSignal.timeout(4000),
            body: JSON.stringify({
              chat_id: tgChatId,
              text: `⏰ *CasaHub Cocina*\n¡Ha terminado el temporizador: *${label}*!`,
              parse_mode: "Markdown",
            }),
          }
        );
        telegramSent = tgRes.ok;
      } catch {
        // Ignore Telegram transient failure
      }
    }

    return NextResponse.json({ ok: true, telegramSent });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Error notificando timer" },
      { status: 500 }
    );
  }
}
