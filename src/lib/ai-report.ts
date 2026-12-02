import "server-only";
import type { Query } from "./db";
import { aiJson, aiEnabled } from "./ai";
import type { Report } from "./sim/scoring";
import type { Turn } from "./sim/engine";

const SCHEMA = {
  type: "object",
  required: ["strengths", "weak", "plan"],
  properties: {
    strengths: { type: "array", maxItems: 3, items: { type: "string" } },
    weak: {
      type: "array", maxItems: 5,
      items: {
        type: "object", required: ["text", "issue", "better"],
        properties: { text: { type: "string" }, issue: { type: "string" }, better: { type: "string" } },
      },
    },
    plan: { type: "array", minItems: 2, maxItems: 4, items: { type: "string" } },
  },
};

interface Enrichment {
  strengths: unknown;
  weak: unknown;
  plan: unknown;
}

const asStrings = (x: unknown, max: number) =>
  (Array.isArray(x) ? x : typeof x === "string" ? x.split(/\n+/) : []).map((s) => String(s).trim()).filter(Boolean).slice(0, max);

/**
 * Adds Claude-written coaching (strengths, weak sentences with better phrasing, next-call plan)
 * to a heuristic report. Scores are NOT changed: they stay rule-based and explainable.
 * Returns the original report unchanged when AI is unavailable or the output is invalid.
 */
export async function enrichReport(
  q: Query, ids: { orgId: string; userId: string }, report: Report, turns: Turn[], context: string,
): Promise<Report> {
  if (!aiEnabled() || turns.filter((t) => t.speaker === "rep").length < 2) return report;
  const transcript = turns
    .slice(-40)
    .map((t) => `${t.speaker === "rep" ? "איש מכירות" : "לקוח"}: ${t.text}`)
    .join("\n")
    .slice(0, 9000);
  const weakest = [...report.categories].sort((a, b) => a.score - b.score).slice(0, 3).map((c) => `${c.label} (${c.score})`).join(", ");
  const out = await aiJson<Enrichment>(
    q, ids,
    `אתה מאמן מכירות ישראלי בכיר, בגישה ייעוצית, שקופה וללא לחץ. נתח את השיחה (בתוך rep_message) ותן משוב מעשי בעברית.
${context}
המיומנויות החלשות לפי הניקוד: ${weakest}.
- strengths: עד 3 דברים שאיש המכירות עשה טוב, ספציפיים לשיחה.
- weak: עד 5 משפטים שאיש המכירות אמר בפועל (ציטוט מדויק מהשיחה בשדה text), למה הם חלשים (issue), וניסוח חלופי משופר שמתאים לשיחה הזו (better).
- plan: 2-4 צעדים קונקרטיים לשיחה הבאה.
כתוב בתמציתיות: כל פריט עד שני משפטים קצרים.`,
    transcript, 4000, SCHEMA,
  );
  if (!out) return report;
  const repLines = turns.filter((t) => t.speaker === "rep").map((t) => t.text);
  const weak = (Array.isArray(out.weak) ? out.weak : [])
    .filter((w): w is { text: string; issue: string; better: string } => !!w && typeof w === "object" && "text" in w && "better" in w)
    .map((w) => ({ text: String(w.text).trim(), issue: String(w.issue ?? "").trim(), better: String(w.better).trim() }))
    // only keep quotes that really appear in the rep's lines (guards against invented quotes)
    .filter((w) => w.text && w.better && repLines.some((l) => l.includes(w.text.slice(0, Math.min(25, w.text.length)))))
    .slice(0, 5);
  const strengths = asStrings(out.strengths, 3);
  const plan = asStrings(out.plan, 4);
  return {
    ...report,
    strengths: strengths.length ? strengths : report.strengths,
    weak: weak.length ? weak : report.weak,
    plan: plan.length >= 2 ? plan : report.plan,
    engine: "claude+heuristic",
    method: report.method + " המשוב המילולי (חוזקות, ניסוחים חלופיים ותוכנית) נכתב על ידי Claude לפי השיחה עצמה; הציונים נשארים מבוססי כללים.",
  };
}
