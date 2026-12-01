"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser, asUser, audit } from "@/lib/auth";
import { parseTranscript } from "@/lib/transcript";
import { saveAnalysis } from "@/lib/analysis";

export type AnalysisState = { error?: string } | undefined;

const schema = z.object({
  title: z.string().trim().min(2, "נא לתת שם לשיחה").max(120),
  transcript: z.string().trim().min(40, "התמלול קצר מדי לניתוח").max(40000, "התמלול ארוך מדי (עד 40,000 תווים)"),
  consent: z.literal("on", { message: "יש לאשר שאתם מורשים להעלות ולעבד את השיחה" }),
});

export async function analyzeTranscript(_: AnalysisState, fd: FormData): Promise<AnalysisState> {
  const s = await requireUser();
  const parsed = schema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { turns, labeled } = parseTranscript(parsed.data.transcript);
  if (turns.filter((t) => t.speaker === "rep").length < 2) return { error: "לא זוהו מספיק משפטים של איש המכירות. סמנו שורות ב״איש מכירות:״ וב״לקוח:״." };
  const id = await saveAnalysis(s, parsed.data.title, "transcript", turns, labeled);
  redirect(`/analysis/${id}`);
}

export async function deleteAnalysis(fd: FormData) {
  const s = await requireUser();
  const id = String(fd.get("id"));
  if (!/^[0-9a-f-]{36}$/i.test(id)) redirect("/analysis");
  await asUser(s, (q) => q("delete from call_analyses where id = $1 and user_id = $2", [id, s.userId]));
  await audit(s, "call_analysis.delete", "call_analysis", { id });
  redirect("/analysis");
}
