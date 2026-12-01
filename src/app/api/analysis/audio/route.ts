import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { sttEnabled } from "@/lib/ai";
import { parseTranscript } from "@/lib/transcript";
import { saveAnalysis } from "@/lib/analysis";

export const runtime = "nodejs";
export const maxDuration = 120;

const MAX_BYTES = 25 * 1024 * 1024;
const TYPES = ["audio/mpeg", "audio/mp3", "audio/wav", "audio/x-wav", "audio/mp4", "audio/m4a", "audio/x-m4a", "audio/webm", "audio/ogg"];

/**
 * Audio upload → transcription → analysis.
 * The audio is processed in memory and never stored. Only the transcript and the report are saved.
 * Requires STT_PROVIDER=openai and STT_API_KEY (Whisper-compatible endpoint, supports Hebrew).
 */
export async function POST(req: Request) {
  const s = await getSession();
  if (!s || !s.orgId) return NextResponse.json({ error: "נדרשת התחברות" }, { status: 401 });
  if (!sttEnabled()) return NextResponse.json({ error: "ספק תמלול לא הוגדר במערכת. אפשר להדביק תמלול טקסט." }, { status: 503 });

  const fd = await req.formData();
  const file = fd.get("audio");
  const title = String(fd.get("title") ?? "").trim().slice(0, 120) || "שיחה מוקלטת";
  if (fd.get("consent") !== "on") return NextResponse.json({ error: "יש לאשר שאתם מורשים להעלות ולעבד את השיחה" }, { status: 400 });
  if (!(file instanceof File)) return NextResponse.json({ error: "לא נבחר קובץ" }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "הקובץ גדול מ-25MB" }, { status: 400 });
  if (file.type && !TYPES.includes(file.type)) return NextResponse.json({ error: "סוג קובץ לא נתמך" }, { status: 400 });

  const provider = process.env.STT_PROVIDER;
  if (provider !== "openai") return NextResponse.json({ error: `ספק התמלול ${provider} לא נתמך` }, { status: 503 });
  const body = new FormData();
  body.append("file", file, file.name || "call.webm");
  body.append("model", process.env.STT_MODEL || "whisper-1");
  body.append("language", "he");
  const r = await fetch(process.env.STT_BASE_URL || "https://api.openai.com/v1/audio/transcriptions", {
    method: "POST", headers: { Authorization: `Bearer ${process.env.STT_API_KEY}` }, body,
  });
  if (!r.ok) return NextResponse.json({ error: "התמלול נכשל אצל הספק. נסו שוב או הדביקו תמלול." }, { status: 502 });
  const { text } = (await r.json()) as { text: string };
  // Whisper does not separate speakers; split into sentences and alternate (shown as an estimate in the report).
  const sentences = text.split(/(?<=[.?!])\s+/).filter(Boolean).join("\n");
  const { turns } = parseTranscript(sentences);
  const id = await saveAnalysis(s, title, "audio", turns, false);
  return NextResponse.json({ id });
}
