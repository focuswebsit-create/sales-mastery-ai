import Link from "next/link";
import { Sparkles, MessagesSquare, ShieldQuestion, ClipboardCheck, PenLine, Target } from "lucide-react";
import { requireUser, asUser } from "@/lib/auth";
import { coachData } from "@/lib/coach";
import { personaById } from "@/lib/sim/personas";
import { PageHeader, Panel, PanelHeader, LinkButton, Progress, Empty, inkOf, Num } from "@/components/ui";
import { SkillRadar, TrendChart } from "@/components/charts";

export const metadata = { title: "המאמן שלי" };

export default async function CoachPage() {
  const s = await requireUser();
  const c = await asUser(s, async (q) => {
    const [o] = await q<{ industry: string }>("select industry from organizations where id = $1", [s.orgId]);
    return coachData(q, s.userId, o.industry);
  });
  const p = personaById(c.plan.simulation.persona);
  const weekPct = Math.round((c.sessionsThisWeek / c.plan.weeklyGoal.sessions) * 100);

  return (
    <>
      <PageHeader title="המאמן שלי" sub="המאמן מכיר את היסטוריית האימונים שלך ובונה כל יום תוכנית לפי הביצועים." />
      <Panel className="p-5 sm:p-6 mb-5">
        <div className="flex gap-4">
          <span className="w-11 h-11 shrink-0 rounded-full bg-primary text-primary-ink grid place-items-center" aria-hidden><Sparkles size={20} /></span>
          <div>
            <div className="text-sm text-muted">משוב אישי</div>
            <p className="text-[17px] leading-relaxed mt-1 max-w-[70ch]">{c.plan.feedback}</p>
          </div>
        </div>
      </Panel>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Panel>
          <PanelHeader title="תוכנית האימון של היום" />
          <ul className="px-5 pb-5 space-y-3">
            <Item icon={<PenLine size={18} />} title="תרגיל מכירה יומי" body={c.plan.drill} />
            <Item icon={<MessagesSquare size={18} />} title={`סימולציה מותאמת: ${p.label}, דרגה ${c.plan.simulation.difficulty}`} body={p.description}
              action={<LinkButton size="sm" variant="soft" href={`/simulator?persona=${p.id}&difficulty=${c.plan.simulation.difficulty}`}>להתחיל</LinkButton>} done={c.today.sim} />
            {c.plan.objection && (
              <Item icon={<ShieldQuestion size={18} />} title="התנגדות לתרגול" body={`״${c.plan.objection.text}״`}
                action={<LinkButton size="sm" variant="soft" href={`/objections/${c.plan.objection.id}#practice`}>לתרגל</LinkButton>} done={c.today.objection} />
            )}
            <Item icon={<ClipboardCheck size={18} />} title="מבחן קצר" body="בנושא שהכי כדאי לחזק עכשיו"
              action={<LinkButton size="sm" variant="soft" href={c.plan.quizId ? `/quizzes/${c.plan.quizId}` : "/quizzes"}>למבחן</LinkButton>} done={c.today.quiz} />
          </ul>
        </Panel>

        <Panel>
          <PanelHeader title="יעד שבועי" />
          <div className="px-5 pb-5 space-y-5">
            <div>
              <div className="flex justify-between text-[15px]"><span className="flex items-center gap-2"><Target size={16} />סימולציות השבוע</span><Num className="font-semibold">{c.sessionsThisWeek}/{c.plan.weeklyGoal.sessions}</Num></div>
              <Progress value={weekPct} tone={weekPct >= 100 ? "high" : "primary"} className="mt-2" label="סימולציות השבוע" />
            </div>
            <div>
              <div className="flex justify-between text-[15px]"><span>ממוצע יעד</span><span className="font-semibold"><Num>{c.avgScore ?? "—"}</Num> מתוך יעד <Num>{c.plan.weeklyGoal.score}</Num></span></div>
              <Progress value={c.avgScore ? (c.avgScore / c.plan.weeklyGoal.score) * 100 : 0} tone={c.avgScore && c.avgScore >= c.plan.weeklyGoal.score ? "high" : "mid"} className="mt-2" label="ממוצע מול יעד" />
            </div>
          </div>
        </Panel>

        <Panel>
          <PanelHeader title="פרופיל מיומנויות" sub="ממוצע מ-8 הסימולציות האחרונות" />
          {c.averages.length >= 3 ? (
            <div className="px-3 pb-3"><SkillRadar data={c.averages.map((a) => ({ label: a.label, value: a.avg }))} /></div>
          ) : <Empty title="נדרשות עוד סימולציות" body="הפרופיל ייבנה אחרי הסימולציה הראשונה." />}
          {c.averages.length > 0 && (
            <ul className="px-5 pb-5 grid grid-cols-2 gap-x-6 gap-y-2 text-[14px]">
              {c.averages.map((a) => (
                <li key={a.key} className="flex justify-between"><span>{a.label}</span><span className="num font-semibold" style={{ color: inkOf(a.avg) }}>{a.avg}</span></li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel>
          <PanelHeader title="מעקב שיפור" />
          <div className="px-3 pb-4">
            {c.trend.length >= 2 ? <TrendChart data={c.trend} /> : <Empty title="עוד אין מגמה" body="אחרי שתי סימולציות תופיע כאן עקומת השיפור." />}
          </div>
        </Panel>
      </div>
      <p className="text-[13px] text-muted mt-4">התוכנית מחושבת מהנתונים שלך לפי כללים קבועים: המיומנות החלשה ביותר קובעת את סוג הלקוח, ההתנגדות והמבחן. <Link className="underline" href="/achievements">להישגים ולדירוג</Link></p>
    </>
  );
}

function Item({ icon, title, body, action, done }: { icon: React.ReactNode; title: string; body: string; action?: React.ReactNode; done?: boolean }) {
  return (
    <li className="flex gap-3 items-start">
      <span className={`w-9 h-9 shrink-0 rounded-[10px] grid place-items-center ${done ? "bg-sig-high-soft text-sig-high-ink" : "bg-surface-2 text-muted"}`} aria-hidden>{icon}</span>
      <div className="flex-1 min-w-0">
        <div className="font-semibold">{title}{done && <span className="text-sig-high-ink text-[13px] font-semibold ms-2">הושלם היום</span>}</div>
        <p className="text-[14px] text-muted">{body}</p>
      </div>
      {action}
    </li>
  );
}
