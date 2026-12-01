import Link from "next/link";
import { Award, Flame, Lock, Medal } from "lucide-react";
import { requireUser, asUser } from "@/lib/auth";
import { LEVELS, levelOf, ACHIEVEMENTS } from "@/lib/game";
import { PageHeader, Panel, PanelHeader, Progress, Badge, cn, Num } from "@/components/ui";

export const metadata = { title: "הישגים ודירוג" };

export default async function AchievementsPage() {
  const s = await requireUser();
  const d = await asUser(s, async (q) => {
    const [me] = await q<{ xp: number; streak: number }>("select xp, streak from users where id = $1", [s.userId]);
    const earned = await q<{ code: string; earned_at: string }>("select code, earned_at from achievements where user_id = $1", [s.userId]);
    const board = await q<{ id: string; name: string; xp: number; week: number }>(
      `select u.id, u.name, u.xp, coalesce((select sum(amount) from xp_events e where e.user_id = u.id and e.created_at > now() - interval '7 days'),0)::int as week
       from users u where u.role = 'sales_rep' or u.id = $1 order by week desc, u.xp desc limit 20`, [s.userId]);
    const objBoard = await q<{ name: string; avg: number; n: number }>(
      `select u.name, round(avg(a.score))::int as avg, count(*)::int as n from objection_attempts a join users u on u.id = a.user_id
       where a.created_at > now() - interval '7 days' group by u.name having count(*) >= 3 order by avg desc limit 10`);
    const [today] = await q<{ sims: number; objs: number }>(
      `select (select count(*)::int from simulations where user_id = $1 and status='completed' and created_at::date = current_date) as sims,
              (select count(*)::int from objection_attempts where user_id = $1 and created_at::date = current_date) as objs`, [s.userId]);
    const [week] = await q<{ sims: number; passed: number; best: number }>(
      `select (select count(*)::int from simulations where user_id = $1 and status='completed' and created_at > date_trunc('week', now())) as sims,
              (select count(*)::int from quiz_attempts where user_id = $1 and passed and finished_at > date_trunc('week', now())) as passed,
              (select coalesce(max(score),0)::int from simulations where user_id = $1 and created_at > date_trunc('week', now())) as best`, [s.userId]);
    const certs = await q<{ id: string; title: string; score: number; finished_at: string }>(
      `select a.id, z.title, a.score, a.finished_at from quiz_attempts a join quizzes z on z.id = a.quiz_id
       where a.user_id = $1 and a.passed order by a.finished_at desc`, [s.userId]);
    return { me, earned, board, objBoard, today, week, certs };
  });
  const lvl = levelOf(d.me.xp);
  const earnedSet = new Map(d.earned.map((e) => [e.code, e.earned_at]));
  const challenges = [
    { title: "אתגר יומי: סימולציה אחת", cur: d.today.sims, target: 1, xp: 20 },
    { title: "אתגר יומי: 3 התנגדויות", cur: d.today.objs, target: 3, xp: 15 },
    { title: "אתגר שבועי: 5 סימולציות", cur: d.week.sims, target: 5, xp: 60 },
    { title: "אתגר שבועי: לעבור מבחן", cur: d.week.passed, target: 1, xp: 40 },
    { title: "אתגר שבועי: ציון 80 בסימולציה", cur: d.week.best >= 80 ? 1 : 0, target: 1, xp: 50 },
  ];

  return (
    <>
      <PageHeader title="הישגים ודירוג" sub="המסלול ממוכר מתחיל ועד מומחה מכירות." />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Panel className="lg:col-span-2">
          <PanelHeader title="מסלול ההתקדמות" sub={<><Num>{d.me.xp.toLocaleString("he-IL")}</Num> XP, {d.me.streak === 1 ? "יום אחד ברצף" : d.me.streak ? <><Num>{d.me.streak}</Num> ימים ברצף</> : "אפשר להתחיל רצף היום"}</>} />
          <ol className="px-5 pb-5 grid grid-cols-1 sm:grid-cols-2 gap-x-6">
            {LEVELS.map((l, i) => {
              const reached = d.me.xp >= l.min;
              const current = lvl.level === i + 1;
              return (
                <li key={l.name} className={cn("flex items-center gap-3 py-2", !reached && "text-muted")}>
                  <span className={cn("num w-8 h-8 shrink-0 rounded-full grid place-items-center text-sm font-semibold",
                    current ? "bg-primary text-primary-ink" : reached ? "bg-primary-soft text-primary" : "bg-surface-2")}>{i + 1}</span>
                  <div className="flex-1">
                    <div className={cn(current && "font-semibold")}>{l.name}</div>
                    {current && lvl.nextName && <Progress value={lvl.progress} className="mt-1" label="התקדמות ברמה" />}
                  </div>
                  <span className="num text-[13px]">{l.min}</span>
                </li>
              );
            })}
          </ol>
        </Panel>

        <Panel>
          <PanelHeader title="אתגרים" />
          <ul className="px-5 pb-5 space-y-4">
            {challenges.map((c) => {
              const pct = Math.min(100, (c.cur / c.target) * 100);
              return (
                <li key={c.title}>
                  <div className="flex justify-between text-[14px]"><span className={pct >= 100 ? "font-semibold text-sig-high-ink" : ""}>{c.title}</span><Num className="text-muted">{Math.min(c.cur, c.target)}/{c.target}</Num></div>
                  <Progress value={pct} tone={pct >= 100 ? "high" : "primary"} className="mt-1.5" label={c.title} />
                </li>
              );
            })}
          </ul>
        </Panel>

        <Panel className="lg:col-span-2">
          <PanelHeader title="דירוג צוותי" sub="XP בשבעת הימים האחרונים" />
          <ol className="divide-y divide-line">
            {d.board.map((u, i) => (
              <li key={u.id} className={cn("flex items-center gap-3 px-5 py-2.5", u.id === s.userId && "bg-surface-2 border-s-[3px] border-primary")}>
                <span className={cn("num w-7 text-center font-semibold", i < 3 ? "text-sig-mid-ink" : "text-muted")}>{i < 3 ? <Medal size={18} className="inline" aria-label={`מקום ${i + 1}`} /> : i + 1}</span>
                <span className="flex-1 font-semibold">{u.name}{u.id === s.userId && <span className="text-muted font-normal"> (את/ה)</span>}</span>
                <span className="text-sm text-muted">סה״כ <Num>{u.xp.toLocaleString("he-IL")}</Num></span>
                <Num className="font-semibold w-16 text-end">+{u.week}</Num>
              </li>
            ))}
          </ol>
        </Panel>

        <Panel>
          <PanelHeader title="תחרות התנגדויות" sub="ממוצע השבוע, מינימום 3 תרגולים" />
          {d.objBoard.length ? (
            <ol className="px-5 pb-5 space-y-2">
              {d.objBoard.map((u, i) => (
                <li key={u.name} className="flex justify-between text-[15px]"><span><span className="num text-muted me-2">{i + 1}</span>{u.name}</span><span className="num font-semibold">{u.avg}</span></li>
              ))}
            </ol>
          ) : <p className="px-5 pb-5 text-sm text-muted">עוד אין משתתפים השבוע. <Link className="text-primary font-semibold" href="/objections">לתרגל התנגדויות</Link></p>}
        </Panel>

        <Panel className="lg:col-span-2">
          <PanelHeader title="הישגים" sub={`${earnedSet.size} מתוך ${Object.keys(ACHIEVEMENTS).length}`} />
          <ul className="px-5 pb-5 grid grid-cols-2 lg:grid-cols-3 gap-2.5">
            {Object.entries(ACHIEVEMENTS).map(([code, a]) => {
              const got = earnedSet.has(code);
              return (
                <li key={code} className={cn("flex gap-3 items-center rounded-[12px] px-3 py-2.5 border", got ? "border-transparent bg-sig-mid-soft" : "border-line text-muted")}>
                  <span className={cn("w-9 h-9 shrink-0 rounded-full grid place-items-center", got ? "bg-sig-mid text-white" : "bg-surface-2")} aria-hidden>{got ? <Award size={18} /> : <Lock size={16} />}</span>
                  <div className="min-w-0">
                    <div className={cn("font-semibold text-[15px]", got && "text-ink")}>{a.title}</div>
                    <div className="text-[13px]">{a.desc}</div>
                  </div>
                </li>
              );
            })}
          </ul>
        </Panel>

        <Panel>
          <PanelHeader title="תעודות" sub="על כל מבחן שעברת" />
          {d.certs.length ? (
            <ul className="px-5 pb-5 space-y-2">
              {d.certs.map((c) => (
                <li key={c.id}><Link href={`/certificate/${c.id}`} className="flex justify-between items-center hover:text-primary"><span>{c.title}</span><Badge tone="high" className="num">{c.score}</Badge></Link></li>
              ))}
            </ul>
          ) : <p className="px-5 pb-5 text-sm text-muted flex items-center gap-2"><Flame size={16} />עברו מבחן כדי לקבל תעודה ראשונה.</p>}
        </Panel>
      </div>
    </>
  );
}
