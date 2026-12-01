import "server-only";
import type { Query } from "./db";

export const LEVELS = [
  { min: 0, name: "מוכר מתחיל" },
  { min: 100, name: "מוכר בהתפתחות" },
  { min: 250, name: "מקשיב פעיל" },
  { min: 500, name: "מברר צרכים" },
  { min: 900, name: "בונה אמון" },
  { min: 1400, name: "מטפל בהתנגדויות" },
  { min: 2000, name: "סוגר עסקאות" },
  { min: 2800, name: "מוכר מקצועי" },
  { min: 3800, name: "מוכר בכיר" },
  { min: 5000, name: "מומחה מכירות" },
];

export function levelOf(xp: number) {
  let idx = 0;
  LEVELS.forEach((l, i) => { if (xp >= l.min) idx = i; });
  const next = LEVELS[idx + 1];
  const cur = LEVELS[idx];
  return {
    level: idx + 1,
    name: cur.name,
    progress: next ? Math.round(((xp - cur.min) / (next.min - cur.min)) * 100) : 100,
    toNext: next ? next.min - xp : 0,
    nextName: next?.name ?? null,
  };
}

export const ACHIEVEMENTS: Record<string, { title: string; desc: string }> = {
  first_sim: { title: "שיחה ראשונה", desc: "השלמת סימולציה ראשונה" },
  sim_80: { title: "שיחה מצוינת", desc: "ציון 80 ומעלה בסימולציה" },
  sim_won: { title: "סגירה ראשונה", desc: "לקוח וירטואלי הסכים להתקדם" },
  expert_win: { title: "סוגר מומחים", desc: "סגירה בדרגת קושי 5" },
  angry_tamer: { title: "מרגיע מקצועי", desc: "סגירה מול לקוח עצבני" },
  quiz_pass: { title: "עברתי מבחן", desc: "עברת מבחן בציון מעבר" },
  quiz_100: { title: "ציון מושלם", desc: "100 במבחן" },
  objections_10: { title: "מטפל מתמיד", desc: "10 תרגולי התנגדויות" },
  objections_50: { title: "שריון התנגדויות", desc: "50 תרגולי התנגדויות" },
  streak_3: { title: "רצף 3 ימים", desc: "אימון שלושה ימים ברציפות" },
  streak_7: { title: "שבוע מלא", desc: "אימון שבעה ימים ברציפות" },
  analysis_1: { title: "מנתח שיחות", desc: "ניתוח שיחה אמיתית ראשונה" },
  level_5: { title: "רמה 5", desc: "הגעת לרמת בונה אמון" },
};

/** Award XP, update streak and level-based achievements. Returns newly earned achievement codes. */
const DAILY_CAP: Record<string, number> = { "תרגול תסריט": 30, "תרגול התנגדות": 200, "סימולציה": 600, "מבחן": 400, "ניתוח שיחה": 90 };

export async function awardXp(q: Query, orgId: string, userId: string, amount: number, reason: string) {
  const cap = DAILY_CAP[reason];
  if (cap) {
    const [t] = await q<{ n: number }>(
      "select coalesce(sum(amount),0)::int as n from xp_events where user_id = $1 and reason = $2 and created_at::date = current_date", [userId, reason]);
    amount = Math.max(0, Math.min(amount, cap - t.n));
  }
  await q("insert into xp_events (org_id, user_id, amount, reason) values ($1,$2,$3,$4)", [orgId, userId, amount, reason]);
  const r = await q<{ xp: number; streak: number; last_active_date: string | null }>(
    `update users set xp = xp + $2,
       streak = case when last_active_date = current_date then streak
                     when last_active_date = current_date - 1 then streak + 1 else 1 end,
       last_active_date = current_date
     where id = $1 returning xp, streak, last_active_date`,
    [userId, amount],
  );
  const u = r[0];
  const earned: string[] = [];
  if (u) {
    if (u.streak >= 3) earned.push(...(await grant(q, orgId, userId, "streak_3")));
    if (u.streak >= 7) earned.push(...(await grant(q, orgId, userId, "streak_7")));
    if (levelOf(u.xp).level >= 5) earned.push(...(await grant(q, orgId, userId, "level_5")));
  }
  return earned;
}

export async function grant(q: Query, orgId: string, userId: string, code: string): Promise<string[]> {
  const r = await q(
    "insert into achievements (org_id, user_id, code) values ($1,$2,$3) on conflict (user_id, code) do nothing returning code",
    [orgId, userId, code],
  );
  return r.length ? [code] : [];
}

export async function completeAssignments(q: Query, userId: string, kind: string, ref: string) {
  await q(
    "update assignments set status = 'done', completed_at = now() where user_id = $1 and kind = $2 and (ref = $3 or ref = '*') and status = 'open'",
    [userId, kind, ref],
  );
}
