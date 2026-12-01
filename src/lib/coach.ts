import "server-only";
import type { Query } from "./db";
import { OBJECTIONS } from "@/content";
import type { CategoryKey, Report } from "./sim/scoring";
import { CATEGORY_LABEL } from "./sim/scoring";
import type { ObjectionCategory, QuizTopic } from "@/content/types";

const MAP: Record<CategoryKey, { persona: string; topic: QuizTopic; obj: ObjectionCategory; drill: string }> = {
  opening: { persona: "rushed", topic: "opening", obj: "communication", drill: "כתוב שלוש פתיחות של עד 15 מילים: מי אתה, למה אתה מתקשר, ובקשת רשות." },
  discovery: { persona: "hidden", topic: "discovery", obj: "need", drill: "בשיחה הבאה שאל חמש שאלות פתוחות לפני שאתה מזכיר מוצר או מחיר." },
  listening: { persona: "angry", topic: "listening", obj: "communication", drill: "אחרי כל תשובה של לקוח היום, שקף לפני שאתה מגיב: ״אם הבנתי נכון…״." },
  trust: { persona: "distrust", topic: "trust", obj: "trust", drill: "תרגל לומר חיסרון אמיתי אחד של המוצר שלך, ואיך אתה מטפל בו." },
  value: { persona: "price_only", topic: "value", obj: "price", drill: "בחר שלוש תכונות של המוצר וכתוב לכל אחת ״וזה אומר בשבילך ש…״." },
  objections: { persona: "skeptic", topic: "objections", obj: "stall", drill: "בכל התנגדות היום: הכר, שאל, ורק אז ענה. בלי לקפוץ לתשובה." },
  negotiation: { persona: "comparer", topic: "negotiation", obj: "competition", drill: "כתוב מה תבקש בתמורה לכל ויתור אפשרי (מועד, התחייבות, הפניה)." },
  closing: { persona: "ready", topic: "closing", obj: "stall", drill: "סיים כל שיחה היום בהצעה לצעד הבא ברור, עם יום ושעה." },
};

export interface CoachData {
  weakest: CategoryKey | null;
  averages: { key: CategoryKey; label: string; avg: number }[];
  sessions: number;
  sessionsThisWeek: number;
  avgScore: number | null;
  trend: { date: string; score: number }[];
  today: { sim: boolean; objection: boolean; quiz: boolean };
  plan: {
    drill: string;
    objection: { id: string; text: string } | null;
    quizTopic: QuizTopic;
    quizId: string | null;
    simulation: { persona: string; difficulty: number };
    weeklyGoal: { sessions: number; score: number };
    feedback: string;
  };
}

export async function coachData(q: Query, userId: string, industry: string): Promise<CoachData> {
  const sims = await q<{ score: number; report: Report; created_at: string; difficulty: number }>(
    "select score, report, created_at, difficulty from simulations where user_id = $1 and status = 'completed' and report is not null order by created_at desc limit 20",
    [userId],
  );
  const sums: Partial<Record<CategoryKey, { s: number; n: number }>> = {};
  for (const sim of sims.slice(0, 8)) {
    for (const c of sim.report.categories ?? []) {
      const e = (sums[c.key] ??= { s: 0, n: 0 });
      e.s += c.score; e.n++;
    }
  }
  const averages = (Object.keys(CATEGORY_LABEL) as CategoryKey[])
    .filter((k) => sums[k])
    .map((k) => ({ key: k, label: CATEGORY_LABEL[k], avg: Math.round(sums[k]!.s / sums[k]!.n) }));
  const weakest = averages.length ? [...averages].sort((a, b) => a.avg - b.avg)[0].key : null;

  const [counts] = await q<{ week: number; sim_today: number; obj_today: number; quiz_today: number }>(
    `select
      (select count(*)::int from simulations where user_id = $1 and status='completed' and created_at > now() - interval '7 days') as week,
      (select count(*)::int from simulations where user_id = $1 and status='completed' and created_at::date = current_date) as sim_today,
      (select count(*)::int from objection_attempts where user_id = $1 and created_at::date = current_date) as obj_today,
      (select count(*)::int from quiz_attempts where user_id = $1 and finished_at::date = current_date) as quiz_today`,
    [userId],
  );
  const practiced = new Set((await q<{ objection_id: string }>("select distinct objection_id from objection_attempts where user_id = $1", [userId])).map((r) => r.objection_id));

  const key: CategoryKey = weakest ?? "discovery";
  const m = MAP[key];
  const day = Math.floor(Date.now() / 86_400_000);
  const cands = OBJECTIONS.filter((o) => o.category === m.obj && !practiced.has(o.id) &&
    (o.industries.includes(industry as never) || o.industries.includes("general")));
  const pool = cands.length ? cands : OBJECTIONS.filter((o) => o.category === m.obj);
  const obj = pool.length ? pool[day % pool.length] : null;

  const quiz = (await q<{ id: string; title: string }>("select id, title from quizzes where org_id is null and title = $1 limit 1", [topicTitle(m.topic)]))[0];
  const avgScore = sims.length ? Math.round(sims.slice(0, 5).reduce((a, s) => a + s.score, 0) / Math.min(5, sims.length)) : null;
  const lastDiff = sims[0]?.difficulty ?? 1;
  const difficulty = avgScore === null ? 1 : avgScore >= 80 ? Math.min(5, lastDiff + 1) : avgScore < 55 ? Math.max(1, lastDiff - 1) : lastDiff;

  const feedback = !sims.length
    ? "עוד אין לי מספיק נתונים עליך. התחל בסימולציה בדרגה 1, ואחריה אבנה לך תוכנית מותאמת."
    : `בחמש השיחות האחרונות הממוצע שלך ${avgScore}. החוזקה הבולטת: ${[...averages].sort((a, b) => b.avg - a.avg)[0]?.label}. ` +
      `מה שהכי כדאי לשפר עכשיו: ${CATEGORY_LABEL[key]} (ממוצע ${averages.find((a) => a.key === key)?.avg}). התוכנית של היום בנויה סביב זה.`;

  return {
    weakest,
    averages,
    sessions: sims.length,
    sessionsThisWeek: counts.week,
    avgScore,
    trend: [...sims].reverse().map((s) => ({ date: new Date(s.created_at).toLocaleDateString("he-IL", { day: "numeric", month: "numeric" }), score: s.score })),
    today: { sim: counts.sim_today > 0, objection: counts.obj_today > 0, quiz: counts.quiz_today > 0 },
    plan: {
      drill: m.drill,
      objection: obj ? { id: obj.id, text: obj.text } : null,
      quizTopic: m.topic,
      quizId: quiz?.id ?? null,
      simulation: { persona: m.persona, difficulty },
      weeklyGoal: { sessions: 5, score: Math.min(95, (avgScore ?? 55) + 5) },
      feedback,
    },
  };
}

import { TOPIC_LABEL } from "@/content";
function topicTitle(t: QuizTopic) {
  return TOPIC_LABEL[t];
}
