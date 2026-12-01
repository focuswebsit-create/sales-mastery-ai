import Link from "next/link";
import { MessagesSquare, ShieldQuestion, ClipboardCheck, Flame, CheckCircle2, Circle, Sparkles } from "lucide-react";
import { requireUser, asUser } from "@/lib/auth";
import { coachData } from "@/lib/coach";
import { levelOf } from "@/lib/game";
import { personaById, DIFFICULTY_LABEL } from "@/lib/sim/personas";
import { Panel, PanelHeader, PageHeader, LinkButton, Progress, Badge, toneOf, Empty, Stat, Num } from "@/components/ui";
import { TrendChart } from "@/components/charts";
import { assignmentHref } from "@/lib/links";

export const metadata = { title: "לוח בקרה" };

export default async function Dashboard() {
  const s = await requireUser();
  const data = await asUser(s, async (q) => {
    const [u] = await q<{ xp: number; streak: number; industry: string }>(
      "select u.xp, u.streak, o.industry from users u join organizations o on o.id = u.org_id where u.id = $1", [s.userId]);
    const coach = await coachData(q, s.userId, u.industry);
    const assignments = await q<{ id: string; title: string; kind: string; ref: string; due_date: string | null }>(
      "select id, title, kind, ref, due_date from assignments where user_id = $1 and status = 'open' order by due_date nulls last limit 5", [s.userId]);
    const recent = await q<{ id: string; persona: string; difficulty: number; score: number; created_at: string }>(
      "select id, persona, difficulty, score, created_at from simulations where user_id = $1 and status = 'completed' order by created_at desc limit 5", [s.userId]);
    return { u, coach, assignments, recent };
  });
  const lvl = levelOf(data.u.xp);
  const { coach } = data;
  const p = personaById(coach.plan.simulation.persona);
  const doneCount = [coach.today.sim, coach.today.objection, coach.today.quiz].filter(Boolean).length;

  return (
    <>
      <PageHeader
        title={`שלום, ${s.name.split(" ")[0]}`}
        sub={doneCount === 3 ? "סיימת את תוכנית האימון של היום. עבודה מצוינת." : `השלמת ${doneCount} מתוך 3 משימות אימון להיום.`}
        action={<LinkButton href="/simulator"><MessagesSquare size={18} />סימולציה חדשה</LinkButton>}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Panel className="lg:col-span-2">
          <PanelHeader title="התוכנית שלך להיום" sub="נבנתה על ידי המאמן לפי השיחות האחרונות שלך"
            action={<LinkButton href="/coach" variant="ghost" size="sm"><Sparkles size={16} />למאמן</LinkButton>} />
          <ul className="px-5 pb-5 divide-y divide-line">
            <PlanRow done={coach.today.sim} icon={<MessagesSquare size={18} />}
              title={`סימולציה: ${p.label}`} sub={`דרגה ${coach.plan.simulation.difficulty} · ${DIFFICULTY_LABEL[coach.plan.simulation.difficulty]}`}
              href={`/simulator?persona=${p.id}&difficulty=${coach.plan.simulation.difficulty}`} cta="להתחיל" />
            {coach.plan.objection && (
              <PlanRow done={coach.today.objection} icon={<ShieldQuestion size={18} />}
                title={`התנגדות לתרגול: ״${coach.plan.objection.text}״`} sub="ענה בכתב וקבל משוב"
                href={`/objections/${coach.plan.objection.id}#practice`} cta="לתרגל" />
            )}
            <PlanRow done={coach.today.quiz} icon={<ClipboardCheck size={18} />}
              title="מבחן קצר" sub="בנושא שהכי כדאי לחזק עכשיו"
              href={coach.plan.quizId ? `/quizzes/${coach.plan.quizId}` : "/quizzes"} cta="למבחן" />
          </ul>
        </Panel>

        <Panel className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm text-muted">רמה {lvl.level}</div>
              <div className="text-xl font-semibold" style={{ fontFamily: "var(--font-display)" }}>{lvl.name}</div>
            </div>
            <Badge tone={data.u.streak > 0 ? "mid" : "neutral"}><Flame size={14} />{data.u.streak === 0 ? "התחילו רצף היום" : data.u.streak === 1 ? "יום אחד ברצף" : <><Num>{data.u.streak}</Num> ימים ברצף</>}</Badge>
          </div>
          <Progress value={lvl.progress} className="mt-4" label="התקדמות לרמה הבאה" />
          <div className="text-[13px] text-muted mt-1.5">
            {lvl.nextName ? <><span className="num">{lvl.toNext}</span> XP עד {lvl.nextName}</> : "הגעת לרמה הגבוהה ביותר"}
          </div>
          <div className="grid grid-cols-2 gap-4 mt-5 pt-5 border-t border-line">
            <Stat label="XP" value={data.u.xp.toLocaleString("he-IL")} />
            <Stat label="ממוצע אחרון" value={coach.avgScore ?? "—"} />
            <Stat label="שיחות השבוע" value={<Num>{coach.sessionsThisWeek}/{coach.plan.weeklyGoal.sessions}</Num>} />
            <Stat label="סה״כ סימולציות" value={coach.sessions} />
          </div>
        </Panel>

        <Panel className="lg:col-span-2">
          <PanelHeader title="מגמת ציונים" sub="ציון כולל בסימולציות (קו מקווקו: 75)" />
          <div className="px-3 pb-4">
            {coach.trend.length >= 2 ? <TrendChart data={coach.trend} /> :
              <Empty title="עוד אין מספיק שיחות לגרף" body="אחרי שתי סימולציות תראו כאן את המגמה." action={<LinkButton href="/simulator" variant="soft">לסימולטור</LinkButton>} />}
          </div>
        </Panel>

        <Panel className="self-start">
          <PanelHeader title="משימות מהמנהל" />
          {data.assignments.length ? (
            <ul className="px-5 pb-5 space-y-3">
              {data.assignments.map((a) => (
                <li key={a.id}>
                  <Link href={assignmentHref(a.kind, a.ref)} className="block hover:text-primary">
                    <div className="font-semibold text-[15px]">{a.title}</div>
                    {a.due_date && <div className="text-[13px] text-muted">עד {new Date(a.due_date).toLocaleDateString("he-IL")}</div>}
                  </Link>
                </li>
              ))}
            </ul>
          ) : <p className="px-5 pb-5 text-muted text-sm">אין כרגע משימות פתוחות.</p>}
        </Panel>

        <Panel className="lg:col-span-3">
          <PanelHeader title="סימולציות אחרונות" action={<LinkButton href="/simulator/history" variant="ghost" size="sm">לכל ההיסטוריה</LinkButton>} />
          {data.recent.length ? (
            <ul className="divide-y divide-line">
              {data.recent.map((r) => (
                <li key={r.id}>
                  <Link href={`/simulator/${r.id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-surface-2">
                    <div>
                      <div className="font-semibold">{personaById(r.persona).label}</div>
                      <div className="text-[13px] text-muted">דרגה {r.difficulty} · {new Date(r.created_at).toLocaleDateString("he-IL")}</div>
                    </div>
                    <Badge tone={toneOf(r.score)} className="num">{r.score}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          ) : <Empty icon={<MessagesSquare size={22} />} title="עוד לא תרגלת שיחה" body="התחילו בלקוח מוכן לסגור בדרגה 1. זה לוקח כחמש דקות." action={<LinkButton href="/simulator?persona=ready&difficulty=1">סימולציה ראשונה</LinkButton>} />}
        </Panel>
      </div>
    </>
  );
}

function PlanRow({ done, icon, title, sub, href, cta }: { done: boolean; icon: React.ReactNode; title: string; sub: string; href: string; cta: string }) {
  return (
    <li className="flex items-center gap-3 py-3.5">
      <span className={done ? "text-sig-high-ink" : "text-muted"} aria-label={done ? "הושלם" : "טרם הושלם"}>
        {done ? <CheckCircle2 size={22} /> : <Circle size={22} />}
      </span>
      <span className="hidden sm:grid w-9 h-9 place-items-center rounded-[10px] bg-surface-2 text-muted">{icon}</span>
      <div className="flex-1 min-w-0">
        <div className={done ? "font-semibold text-muted" : "font-semibold"}>{title}</div>
        <div className="text-[13px] text-muted">{sub}</div>
      </div>
      <LinkButton href={href} variant={done ? "ghost" : "soft"} size="sm">{done ? "שוב" : cta}</LinkButton>
    </li>
  );
}
