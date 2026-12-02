"use server";
import { requireUser, asUser } from "@/lib/auth";
import { objectionById } from "@/content";
import { features, keywordHits } from "@/lib/sim/analyze";
import { aiJson, sanitizeUserText } from "@/lib/ai";
import { awardXp, grant, completeAssignments } from "@/lib/game";

export interface PracticeFeedback {
  ok: boolean;
  error?: string;
  score?: number;
  good?: string[];
  improve?: string[];
  engine?: "claude" | "heuristic";
}

export async function evaluateObjection(objectionId: string, answerRaw: string): Promise<PracticeFeedback> {
  const s = await requireUser();
  const o = objectionById(objectionId);
  if (!o) return { ok: false, error: "ההתנגדות לא נמצאה" };
  const answer = sanitizeUserText(answerRaw ?? "");
  if (answer.length < 10) return { ok: false, error: "כתבו תשובה מלאה יותר (לפחות משפט אחד)" };

  return asUser(s, async (q) => {
    let score: number;
    let good: string[] = [];
    let improve: string[] = [];
    let engine: "claude" | "heuristic" = "heuristic";

    const ai = await aiJson<{ score: number; good: string[]; improve: string[] }>(
      q, { orgId: s.orgId!, userId: s.userId },
      `אתה מאמן מכירות ישראלי בכיר. הערך תשובה של איש מכירות להתנגדות הלקוח "${o.text}".
תשובה מומלצת לייחוס: "${o.recommended}". קריטריונים: הכרה ברגש, שאלת בירור, ערך מותאם, שקיפות, צעד הבא, ללא לחץ או הטעיה.
החזר ציון 0-100, עד 3 נקודות חוזק ועד 3 נקודות לשיפור, בעברית.`,
      answer, 800,
      { type: "object", required: ["score", "good", "improve"], properties: {
        score: { type: "integer", minimum: 0, maximum: 100 },
        good: { type: "array", items: { type: "string" }, maxItems: 3 },
        improve: { type: "array", items: { type: "string" }, maxItems: 3 } } },
    );
    if (ai && typeof ai.score === "number") {
      score = Math.max(0, Math.min(100, Math.round(ai.score)));
      good = (ai.good ?? []).slice(0, 3).map(String);
      improve = (ai.improve ?? []).slice(0, 3).map(String);
      engine = "claude";
    } else {
      const f = features(answer);
      const hits = keywordHits(answer, o.keywords);
      score = 20;
      if (f.empathy || f.summarize) { score += 18; good.push("הכרת בדברי הלקוח לפני שענית"); } else improve.push("פתחו בהכרה: ״מבין לגמרי למה זה חשוב לך…״");
      if (f.isQuestion) { score += 18; good.push("שאלת שאלה כדי להבין מה עומד מאחורי ההתנגדות"); } else improve.push(`הוסיפו שאלת בירור, למשל: ״${o.questions[0]}״`);
      if (f.value || f.transparency || f.story) { score += 14; good.push("הבאת ערך, שקיפות או דוגמה"); } else improve.push("חברו את התשובה לערך שחשוב ללקוח, לא רק למחיר או למוצר");
      if (f.close || f.nextStep) { score += 10; good.push("הצעת צעד הבא"); } else improve.push("סיימו בהצעה לצעד הבא קטן וברור");
      score += Math.min(20, hits.length * 7);
      if (hits.length) good.push(`השתמשת במילים מרכזיות: ${hits.slice(0, 3).join(", ")}`);
      if (f.pressure) { score -= 30; improve.unshift("הסירו משפטי לחץ ודחיפות. הם מגבירים את ההתנגדות"); }
      if (f.badmouth) { score -= 20; improve.unshift("אל תשמיצו מתחרים. השוו בצורה עניינית"); }
      if (f.discount && !f.value) { score -= 10; improve.push("אל תמהרו להציע הנחה לפני שהבנתם את ההתנגדות"); }
      if (f.monologue) { score -= 8; improve.push("קצרו. תשובה של 2-3 משפטים עובדת טוב יותר"); }
      score = Math.max(0, Math.min(100, score));
    }
    await q("insert into objection_attempts (org_id, user_id, objection_id, answer, score, feedback) values ($1,$2,$3,$4,$5,$6)",
      [s.orgId, s.userId, o.id, answer, score, JSON.stringify({ good, improve, engine })]);
    await awardXp(q, s.orgId!, s.userId, 5 + Math.round(score / 10), "תרגול התנגדות");
    const [c] = await q<{ n: number }>("select count(*)::int as n from objection_attempts where user_id = $1", [s.userId]);
    if (c.n >= 10) await grant(q, s.orgId!, s.userId, "objections_10");
    if (c.n >= 50) await grant(q, s.orgId!, s.userId, "objections_50");
    await completeAssignments(q, s.userId, "objection", o.id);
    return { ok: true, score, good: good.slice(0, 4), improve: improve.slice(0, 4), engine };
  });
}
