import net from "node:net";
import { NextResponse } from "next/server";

const PIPER_HOST = process.env.WYOMING_PIPER_HOST || "wyoming-piper";
const PIPER_PORT = Number(process.env.WYOMING_PIPER_PORT || "10200");

function buildWavBuffer(pcm: Buffer, rate: number, width: number, channels: number): Buffer {
  const header = Buffer.alloc(44);
  const byteRate = rate * channels * width;
  const blockAlign = channels * width;
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(rate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(width * 8, 34);
  header.write("data", 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

function synthesizeWithWyomingPiper(text: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host: PIPER_HOST, port: PIPER_PORT });
    const timeout = setTimeout(() => {
      socket.destroy();
      reject(new Error("Wyoming Piper timeout"));
    }, 10_000);

    let buffer = Buffer.alloc(0);
    let audioRate = 22050;
    let audioWidth = 2;
    let audioChannels = 1;
    const pcmChunks: Buffer[] = [];
    let expectedPayload = 0;
    let pendingHeader: { type: string; data?: Record<string, unknown>; payload_length?: number } | null = null;

    const finish = (err?: Error) => {
      clearTimeout(timeout);
      socket.destroy();
      if (err) reject(err);
      else resolve(buildWavBuffer(Buffer.concat(pcmChunks), audioRate, audioWidth, audioChannels));
    };

    socket.on("connect", () => {
      const dataObj = { text };
      const dataBytes = Buffer.from(JSON.stringify(dataObj), "utf8");
      const headerLine = JSON.stringify({
        type: "synthesize",
        data_length: dataBytes.length,
      });
      socket.write(Buffer.concat([Buffer.from(headerLine + "\n", "utf8"), dataBytes]));
    });

    socket.on("data", (chunk: Buffer) => {
      buffer = Buffer.concat([buffer, chunk]);

      while (true) {
        if (pendingHeader) {
          const dataLen = Number((pendingHeader as { data_length?: number }).data_length || 0);
          const totalNeeded = dataLen + expectedPayload;
          if (buffer.length < totalNeeded) break;

          const dataSlice = buffer.subarray(0, dataLen);
          const payloadSlice = buffer.subarray(dataLen, totalNeeded);
          buffer = buffer.subarray(totalNeeded);

          let eventData: Record<string, unknown> = pendingHeader.data || {};
          if (dataLen > 0) {
            try {
              eventData = { ...eventData, ...JSON.parse(dataSlice.toString("utf8")) };
            } catch {
              // ignore
            }
          }

          if (pendingHeader.type === "audio-start") {
            audioRate = Number(eventData.rate || 22050);
            audioWidth = Number(eventData.width || 2);
            audioChannels = Number(eventData.channels || 1);
          } else if (pendingHeader.type === "audio-chunk" && payloadSlice.length > 0) {
            pcmChunks.push(payloadSlice);
          } else if (pendingHeader.type === "audio-stop") {
            finish();
            return;
          }

          pendingHeader = null;
          expectedPayload = 0;
        } else {
          const nlIdx = buffer.indexOf("\n");
          if (nlIdx === -1) break;
          const line = buffer.subarray(0, nlIdx).toString("utf8").trim();
          buffer = buffer.subarray(nlIdx + 1);
          if (!line) continue;
          try {
            const parsed = JSON.parse(line);
            pendingHeader = parsed;
            expectedPayload = Number(parsed.payload_length || 0);
          } catch {
            // ignore malformed line
          }
        }
      }
    });

    socket.on("error", (err) => finish(err));
  });
}

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as { text?: string };
    const text = (body.text || "").trim().slice(0, 600);
    if (!text) {
      return NextResponse.json({ error: "Falta texto" }, { status: 400 });
    }

    const wav = await synthesizeWithWyomingPiper(text);
    return new NextResponse(new Uint8Array(wav), {
      status: 200,
      headers: {
        "Content-Type": "audio/wav",
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Wyoming Piper no disponible, usa voz del navegador" },
      { status: 503 }
    );
  }
}
