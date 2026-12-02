import "server-only";
import { asUser, audit, type Session } from "@/lib/auth";
import { scoreConversation } from "@/lib/sim/scoring";
import { enrichReport } from "@/lib/ai-report";
import { awardXp, grant } from "@/lib/game";
import type { Turn } from "@/lib/sim/engine";

export async function saveAnalysis(
  s: Session, title: string, source: "transcript" | "audio",
  turns: Turn[], labeled: boolean,
) {
  const base = scoreConversation(turns, null, "heuristic");
  const text = turns.map((t) => `${t.speaker === "rep" ? "איש מכירות" : "לקוח"}: ${t.text}`).join("\n");
  const id = await asUser(s, async (q) => {
    const report = await enrichReport(q, { orgId: s.orgId!, userId: s.userId }, base, turns, "שיחת מכירה אמיתית שהועלתה לניתוח.");
    const [row] = await q<{ id: string }>(
      "insert into call_analyses (org_id, user_id, title, source, transcript, report, score) values ($1,$2,$3,$4,$5,$6,$7) returning id",
      [s.orgId, s.userId, title, source, text, JSON.stringify({ ...report, labeled }), report.overall],
    );
    await awardXp(q, s.orgId!, s.userId, 15, "ניתוח שיחה");
    await grant(q, s.orgId!, s.userId, "analysis_1");
    return row.id;
  });
  await audit(s, "call_analysis.create", "call_analysis", { id, source });
  return id;
}

