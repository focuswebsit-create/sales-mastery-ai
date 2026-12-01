import Link from "next/link";
import { Download } from "lucide-react";
import { requireRole, asUser, MANAGER_ROLES } from "@/lib/auth";
import type { Report, CategoryKey } from "@/lib/sim/scoring";
import { CATEGORY_LABEL } from "@/lib/sim/scoring";
import { PageHeader, Panel, PanelHeader, Badge, toneOf, Progress, Empty, Button, Stat } from "@/components/ui";
import { CategoryBars, TrendChart } from "@/components/charts";
import { GoalForm } from "@/components/admin-forms";
import { deleteGoal } from "@/app/actions/admin";

export const metadata = { title: "דוחות ביצועים" };

const TIPS: Record<CategoryKey, string> = {
  opening: "תרגול פתיחות קצרות מול ״לקוח שממהר״",
  discovery: "הקצו סימולציה מול ״התנגדויות נסתרות״ ואת מבחן בירור צרכים",
  listening: "סימולציה מול ״לקוחה עצבנית״ עם דגש על שיקוף",
  trust: "מבחן אתיקה וסימולציה מול ״לא סומכת על אנשי מכירות״",
  value: "התנגדויות מחיר וסימולציה מול ״מחפש רק מחיר״",
  objections: "תחרות התנגדויות שבועית ותרגול יומי במרכז ההתנגדויות",
  negotiation: "תסריט משא ומתן וסימולציה מול ״משווה מתחרים״",
  closing: "מבחן סגירה וסימולציה מול ״מוכן לסגור״ בדרגה 3 ומעלה",
};

export default async function ReportsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const s = await requireRole(MANAGER_ROLES);
  const sp = await searchParams;
  const days = [7, 30, 90].includes(Number(sp.days)) ? Number(sp.days) : 30;
  const d = await asUser(s, async (q) => {
    const sims = await q<{ user_id: string; score: number; report: Report; created_at: string }>(
      "select user_id, score, report, created_at from simulations where status='completed' and created_at > now() - ($1 || ' days')::interval", [String(days)]);
    const reps = await q<{ id: string; name: string; team: string | null; sims: number; avg: number | null; quiz_avg: number | null; obj_avg: number | null; xp: number }>(
      `select u.id, u.name, t.name as team,
        (select count(*)::int from simulations s where s.user_id = u.id and s.status='completed' and s.created_at > now() - ($1 || ' days')::interval) as sims,
        (select round(avg(score))::int from simulations s where s.user_id = u.id and s.status='completed' and s.created_at > now() - ($1 || ' days')::interval) as avg,
        (select round(avg(score))::int from quiz_attempts a where a.user_id = u.id and a.finished_at > now() - ($1 || ' days')::interval) as quiz_avg,
        (select round(avg(score))::int from objection_attempts a where a.user_id = u.id and a.created_at > now() - ($1 || ' days')::interval) as obj_avg,
        u.xp
       from users u left join teams t on t.id = u.team_id where u.is_active and u.role in ('sales_rep','sales_manager') order by avg desc nulls last`, [String(days)]);
    const [quiz] = await q<{ total: number; passed: number }>(
      "select count(*)::int as total, count(*) filter (where passed)::int as passed from quiz_attempts where finished_at > now() - ($1 || ' days')::interval", [String(days)]);
    const goals = await q<{ id: string; title: string; metric: string; target: number; due_date: string | null }>("select id, title, metric, target, due_date from training_goals order by created_at desc");
    const [week] = await q<{ per_rep: number }>(
      `select coalesce(round(count(*)::numeric / nullif((select count(*) from users where role='sales_rep' and is_active),0), 1), 0)::float as per_rep
       from simulations where status='completed' and created_at > now() - interval '7 days'`);
    return { sims, reps, quiz, goals, week };
  });

  const sums: Partial<Record<CategoryKey, { s: number; n: number }>> = {};
  d.sims.forEach((x) => x.report?.categories?.forEach((c) => { const e = (sums[c.key] ??= { s: 0, n: 0 }); e.s += c.score; e.n++; }));
  const cats = (Object.keys(sums) as CategoryKey[]).map((k) => ({ key: k, label: CATEGORY_LABEL[k], value: Math.round(sums[k]!.s / sums[k]!.n) }));
  const weakest = [...cats].sort((a, b) => a.value - b.value).slice(0, 3);
  const avgAll = d.sims.length ? Math.round(d.sims.reduce((a, x) => a + x.score, 0) / d.sims.length) : null;
  const passRate = d.quiz.total ? Math.round((d.quiz.passed / d.quiz.total) * 100) : null;

  const byDay = new Map<string, { s: number; n: number }>();
  [...d.sims].sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()).forEach((x) => {
    const k = new Date(x.created_at).toLocaleDateString("he-IL", { day: "numeric", month: "numeric" });
    const e = byDay.get(k) ?? { s: 0, n: 0 }; e.s += x.score; e.n++; byDay.set(k, e);
  });
  const trend = [...byDay.entries()].map(([date, v]) => ({ date, score: Math.round(v.s / v.n) }));
  const metricValue = (m: string) => (m === "avg_sim_score" ? avgAll : m === "quiz_pass_rate" ? passRate : d.week.per_rep);

  return (
    <>
      <PageHeader
        title="דוחות ביצועים"
        sub={`נתוני ${days} הימים האחרונים`}
        action={<>
          <nav aria-label="טווח זמן" className="flex gap-1 p-1 bg-surface-2 rounded-[12px]">
            {[7, 30, 90].map((n) => (
              <Link key={n} href={`/admin/reports?days=${n}`} aria-current={n === days ? "true" : undefined}
                className={`h-8 px-3 rounded-[9px] text-sm font-semibold grid place-items-center ${n === days ? "bg-surface shadow-panel" : "text-muted"}`}>{n} ימים</Link>
            ))}
          </nav>
          <a href={`/api/export?days=${days}`}><Button variant="secondary" type="button"><Download size={16} />ייצוא CSV</Button></a>
        </>}
      />

      <Panel className="p-5 mb-5 grid grid-cols-2 sm:grid-cols-4 gap-5">
        <Stat label="סימולציות" value={d.sims.length} />
        <Stat label="ממוצע ציון" value={avgAll ?? "—"} />
        <Stat label="מעבר מבחנים" value={passRate !== null ? `${passRate}%` : "—"} hint={`${d.quiz.passed}/${d.quiz.total} ניסיונות`} />
        <Stat label="סימולציות לעובד בשבוע" value={d.week.per_rep} />
      </Panel>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Panel>
          <PanelHeader title="מיומנויות הצוות" sub="ממוצע לפי קטגוריה בכל הסימולציות" />
          <div className="px-3 pb-4">{cats.length ? <CategoryBars data={cats} /> : <Empty title="אין סימולציות בטווח הזה" />}</div>
        </Panel>
        <Panel>
          <PanelHeader title="חולשות צוותיות והמלצות" />
          {weakest.length ? (
            <ul className="px-5 pb-5 space-y-4">
              {weakest.map((w) => (
                <li key={w.key}>
                  <div className="flex justify-between"><span className="font-semibold">{w.label}</span><Badge tone={toneOf(w.value)} className="num">{w.value}</Badge></div>
                  <p className="text-[14px] text-muted mt-1">המלצה: {TIPS[w.key]}. <Link href="/admin" className="text-primary font-semibold">להקצאה</Link></p>
                </li>
              ))}
            </ul>
          ) : <Empty title="אין מספיק נתונים" />}
        </Panel>

        <Panel className="lg:col-span-2 overflow-hidden">
          <PanelHeader title="השוואת עובדים" />
          <div className="overflow-x-auto">
            <table className="w-full text-[15px] min-w-[640px]">
              <thead className="text-[13px] text-muted border-y border-line">
                <tr>
                  <th className="text-start font-semibold px-5 py-2.5">עובד</th>
                  <th className="text-start font-semibold px-3">צוות</th>
                  <th className="text-start font-semibold px-3">סימולציות</th>
                  <th className="text-start font-semibold px-3">ממוצע סימולציה</th>
                  <th className="text-start font-semibold px-3">ממוצע מבחנים</th>
                  <th className="text-start font-semibold px-3">ממוצע התנגדויות</th>
                  <th className="text-start font-semibold px-3">XP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {d.reps.map((r) => (
                  <tr key={r.id} className="hover:bg-surface-2">
                    <td className="px-5 py-2.5 font-semibold"><Link href={`/admin/users/${r.id}`} className="hover:text-primary">{r.name}</Link></td>
                    <td className="px-3 text-muted">{r.team ?? "—"}</td>
                    <td className="px-3 num">{r.sims}</td>
                    <td className="px-3">{r.avg !== null ? <div className="flex items-center gap-2"><span className="num w-7">{r.avg}</span><Progress value={r.avg} tone={toneOf(r.avg)} className="w-24" label={`ממוצע ${r.name}`} /></div> : "—"}</td>
                    <td className="px-3 num">{r.quiz_avg ?? "—"}</td>
                    <td className="px-3 num">{r.obj_avg ?? "—"}</td>
                    <td className="px-3 num">{r.xp.toLocaleString("he-IL")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel>
          <PanelHeader title="מגמת ציון יומית" />
          <div className="px-3 pb-4">{trend.length >= 2 ? <TrendChart data={trend} /> : <Empty title="אין מספיק נתונים" />}</div>
        </Panel>

        <Panel>
          <PanelHeader title="יעדי הכשרה" />
          <ul className="px-5 space-y-4">
            {d.goals.map((g) => {
              const v = metricValue(g.metric);
              const pct = v !== null ? Math.min(100, Math.round((Number(v) / g.target) * 100)) : 0;
              return (
                <li key={g.id}>
                  <div className="flex justify-between items-center gap-2">
                    <span className="font-semibold text-[15px]">{g.title}</span>
                    <form action={deleteGoal}><input type="hidden" name="id" value={g.id} /><Button variant="ghost" size="sm" type="submit" aria-label={`מחיקת היעד ${g.title}`}>מחיקה</Button></form>
                  </div>
                  <div className="flex justify-between text-[13px] text-muted"><span>{v ?? "—"} מתוך {g.target}</span>{g.due_date && <span>עד {new Date(g.due_date).toLocaleDateString("he-IL")}</span>}</div>
                  <Progress value={pct} tone={pct >= 100 ? "high" : "primary"} className="mt-1" label={g.title} />
                </li>
              );
            })}
          </ul>
          <div className="p-5 border-t border-line mt-4"><GoalForm /></div>
        </Panel>
      </div>
    </>
  );
}
