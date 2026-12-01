import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole, asUser, MANAGER_ROLES, ROLE_LABEL, type Role } from "@/lib/auth";
import { levelOf } from "@/lib/game";
import { personaById } from "@/lib/sim/personas";
import type { Report } from "@/lib/sim/scoring";
import { PageHeader, Panel, PanelHeader, Badge, toneOf, Button, Select, Label, Stat, Empty } from "@/components/ui";
import { CategoryBars, TrendChart } from "@/components/charts";
import { updateMember } from "@/app/actions/admin";

export const metadata = { title: "פרטי עובד" };

export default async function MemberPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { id } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const s = await requireRole(MANAGER_ROLES);
  const d = await asUser(s, async (q) => {
    const u = (await q<{ id: string; name: string; email: string; role: Role; team_id: string | null; xp: number; streak: number; is_active: boolean; created_at: string }>(
      "select id, name, email, role, team_id, xp, streak, is_active, created_at from users where id = $1", [id]))[0];
    if (!u) return null;
    return {
      u,
      teams: await q<{ id: string; name: string }>("select id, name from teams order by name"),
      sims: await q<{ id: string; persona: string; difficulty: number; score: number; report: Report; created_at: string }>(
        "select id, persona, difficulty, score, report, created_at from simulations where user_id = $1 and status='completed' order by created_at desc limit 20", [id]),
      quizzes: await q<{ id: string; title: string; score: number; passed: boolean; finished_at: string }>(
        "select a.id, z.title, a.score, a.passed, a.finished_at from quiz_attempts a join quizzes z on z.id = a.quiz_id where a.user_id = $1 and a.finished_at is not null order by a.finished_at desc limit 10", [id]),
      calls: await q<{ id: string; title: string; score: number }>("select id, title, score from call_analyses where user_id = $1 order by created_at desc limit 10", [id]),
      tasks: await q<{ title: string; status: string; due_date: string | null }>("select title, status, due_date from assignments where user_id = $1 order by created_at desc limit 10", [id]),
    };
  });
  if (!d) notFound();
  const { u } = d;
  const sums: Record<string, { label: string; s: number; n: number }> = {};
  d.sims.forEach((x) => x.report?.categories?.forEach((c) => { const e = (sums[c.key] ??= { label: c.label, s: 0, n: 0 }); e.s += c.score; e.n++; }));
  const cats = Object.values(sums).map((v) => ({ label: v.label, value: Math.round(v.s / v.n) }));
  const avg = d.sims.length ? Math.round(d.sims.reduce((a, x) => a + x.score, 0) / d.sims.length) : null;
  const canEdit = !(s.role === "sales_manager" && u.role !== "sales_rep");

  return (
    <>
      <PageHeader title={u.name} sub={<span dir="ltr">{u.email}</span>} action={<Link href="/admin" className="text-sm text-primary font-semibold">חזרה לצוות</Link>} />
      {sp.saved && <p role="status" className="mb-4 text-sm text-sig-high-ink font-semibold">השינויים נשמרו</p>}
      {sp.err === "self" && <p role="alert" className="mb-4 text-sm text-sig-low-ink font-semibold">אי אפשר לשנות את התפקיד שלך או להשבית את עצמך.</p>}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Panel className="p-5">
          <div className="grid grid-cols-2 gap-4">
            <Stat label="רמה" value={levelOf(u.xp).level} hint={levelOf(u.xp).name} />
            <Stat label="XP" value={u.xp.toLocaleString("he-IL")} />
            <Stat label="ממוצע סימולציות" value={avg ?? "—"} />
            <Stat label="רצף ימים" value={u.streak} />
          </div>
          {canEdit ? (
            <form action={updateMember} className="mt-6 pt-5 border-t border-line space-y-3">
              <input type="hidden" name="id" value={u.id} />
              <div>
                <Label htmlFor="m-role">תפקיד</Label>
                <Select id="m-role" name="role" defaultValue={u.role}>
                  <option value="sales_rep">{ROLE_LABEL.sales_rep}</option>
                  {s.role !== "sales_manager" && <option value="sales_manager">{ROLE_LABEL.sales_manager}</option>}
                  {s.role !== "sales_manager" && <option value="company_admin">{ROLE_LABEL.company_admin}</option>}
                </Select>
              </div>
              <div>
                <Label htmlFor="m-team">צוות</Label>
                <Select id="m-team" name="team_id" defaultValue={u.team_id ?? ""}>
                  <option value="">ללא צוות</option>
                  {d.teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </Select>
              </div>
              <label className="flex items-center gap-2 text-[15px]"><input type="checkbox" name="is_active" defaultChecked={u.is_active} className="w-4 h-4 accent-[var(--primary)]" />משתמש פעיל</label>
              <Button type="submit" variant="secondary" className="w-full">שמירה</Button>
            </form>
          ) : <p className="mt-5 text-sm text-muted">רק מנהל חברה יכול לערוך משתמש בתפקיד הזה.</p>}
        </Panel>

        <Panel className="lg:col-span-2">
          <PanelHeader title="מיומנויות" sub="ממוצע מכל הסימולציות" />
          <div className="px-3 pb-4">{cats.length ? <CategoryBars data={cats} /> : <Empty title="אין עדיין סימולציות" />}</div>
        </Panel>

        <Panel className="lg:col-span-2">
          <PanelHeader title="מגמה" />
          <div className="px-3 pb-4">{d.sims.length >= 2 ? <TrendChart data={[...d.sims].reverse().map((x) => ({ date: new Date(x.created_at).toLocaleDateString("he-IL", { day: "numeric", month: "numeric" }), score: x.score }))} /> : <Empty title="אין מספיק נתונים" />}</div>
        </Panel>

        <Panel>
          <PanelHeader title="משימות" />
          {d.tasks.length ? (
            <ul className="px-5 pb-5 space-y-2 text-[14px]">
              {d.tasks.map((t, i) => <li key={i} className="flex justify-between gap-2"><span>{t.title}</span><Badge tone={t.status === "done" ? "high" : "neutral"}>{t.status === "done" ? "בוצע" : "פתוח"}</Badge></li>)}
            </ul>
          ) : <p className="px-5 pb-5 text-sm text-muted">אין משימות.</p>}
        </Panel>

        <Panel className="lg:col-span-2">
          <PanelHeader title="סימולציות" />
          {d.sims.length ? (
            <ul className="divide-y divide-line">
              {d.sims.map((x) => (
                <li key={x.id}><Link href={`/simulator/${x.id}`} className="flex justify-between items-center px-5 py-2.5 hover:bg-surface-2">
                  <span>{personaById(x.persona).label} <span className="text-muted text-[13px]">· דרגה {x.difficulty} · {new Date(x.created_at).toLocaleDateString("he-IL")}</span></span>
                  <Badge tone={toneOf(x.score)} className="num">{x.score}</Badge>
                </Link></li>
              ))}
            </ul>
          ) : <Empty title="אין סימולציות" />}
        </Panel>

        <Panel>
          <PanelHeader title="מבחנים וניתוחי שיחות" />
          <ul className="px-5 pb-5 space-y-2 text-[14px]">
            {d.quizzes.map((z) => <li key={z.id}><Link href={`/quizzes/attempt/${z.id}`} className="flex justify-between hover:text-primary"><span>{z.title}</span><Badge tone={z.passed ? "high" : toneOf(z.score)} className="num">{z.score}</Badge></Link></li>)}
            {d.calls.map((c) => <li key={c.id}><Link href={`/analysis/${c.id}`} className="flex justify-between hover:text-primary"><span>שיחה: {c.title}</span><Badge tone={toneOf(c.score)} className="num">{c.score}</Badge></Link></li>)}
            {!d.quizzes.length && !d.calls.length && <li className="text-muted">אין נתונים.</li>}
          </ul>
        </Panel>
      </div>
    </>
  );
}
