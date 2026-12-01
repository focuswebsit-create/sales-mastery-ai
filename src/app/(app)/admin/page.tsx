import Link from "next/link";
import { requireRole, asUser, MANAGER_ROLES, ROLE_LABEL, type Role } from "@/lib/auth";
import { OBJECTIONS, SCRIPTS } from "@/content";
import { PERSONAS } from "@/lib/sim/personas";
import { PageHeader, Panel, PanelHeader, Badge, toneOf, Button, Input, Empty } from "@/components/ui";
import { InviteForm, AssignForm, CopyLink } from "@/components/admin-forms";
import { revokeInvite, createTeam, deleteAssignment } from "@/app/actions/admin";

export const metadata = { title: "צוות ועובדים" };

export default async function AdminHome() {
  const s = await requireRole(MANAGER_ROLES);
  const d = await asUser(s, async (q) => ({
    members: await q<{ id: string; name: string; email: string; role: Role; team: string | null; xp: number; last_active_date: string | null; is_active: boolean; sims: number; avg: number | null; passed: number; open_tasks: number }>(
      `select u.id, u.name, u.email, u.role, t.name as team, u.xp, u.last_active_date, u.is_active,
        (select count(*)::int from simulations s where s.user_id = u.id and s.status='completed') as sims,
        (select round(avg(score))::int from simulations s where s.user_id = u.id and s.status='completed') as avg,
        (select count(*)::int from quiz_attempts a where a.user_id = u.id and a.passed) as passed,
        (select count(*)::int from assignments a where a.user_id = u.id and a.status='open') as open_tasks
       from users u left join teams t on t.id = u.team_id order by u.is_active desc, u.role, u.name`),
    teams: await q<{ id: string; name: string; n: number }>("select t.id, t.name, (select count(*)::int from users u where u.team_id = t.id) as n from teams t order by name"),
    invites: await q<{ id: string; email: string; role: Role; expires_at: string; token: string }>("select id, email, role, expires_at, token from invitations where accepted_at is null and expires_at > now() order by created_at desc"),
    quizzes: await q<{ id: string; title: string }>("select id, title from quizzes order by org_id is null, title"),
    content: await q<{ id: string; title: string }>("select id, title from training_content order by created_at desc"),
    assignments: await q<{ id: string; title: string; name: string; due_date: string | null; status: string }>(
      "select a.id, a.title, u.name, a.due_date, a.status from assignments a join users u on u.id = a.user_id order by a.created_at desc limit 30"),
  }));
  const active = d.members.filter((m) => m.is_active);

  return (
    <>
      <PageHeader title="צוות ועובדים" sub={`${active.length} משתמשים פעילים · ${d.teams.length} צוותים`} />
      <Panel className="mb-5 overflow-hidden">
        <PanelHeader title="עובדים" sub="לחצו על עובד לפרטים, שינוי תפקיד או השבתה" />
        <div className="overflow-x-auto">
          <table className="w-full text-[15px] min-w-[720px]">
            <thead className="text-[13px] text-ink/80 text-start border-y border-line bg-surface-2">
              <tr>
                <th className="text-start font-semibold px-5 py-2.5">שם</th>
                <th className="text-start font-semibold px-3">תפקיד</th>
                <th className="text-start font-semibold px-3">צוות</th>
                <th className="text-start font-semibold px-3">סימולציות</th>
                <th className="text-start font-semibold px-3">ממוצע</th>
                <th className="text-start font-semibold px-3">מבחנים שעבר</th>
                <th className="text-start font-semibold px-3">משימות פתוחות</th>
                <th className="text-start font-semibold px-3">פעילות אחרונה</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {d.members.map((m) => (
                <tr key={m.id} className={m.is_active ? "hover:bg-surface-2" : "opacity-50"}>
                  <td className="px-5 py-2.5"><Link href={`/admin/users/${m.id}`} className="font-semibold hover:text-primary">{m.name}</Link><div className="text-[12px] text-muted" dir="ltr">{m.email}</div></td>
                  <td className="px-3">{ROLE_LABEL[m.role]}{!m.is_active && " (מושבת)"}</td>
                  <td className="px-3 text-muted">{m.team ?? "—"}</td>
                  <td className="px-3 num">{m.sims}</td>
                  <td className="px-3">{m.avg !== null ? <Badge tone={toneOf(m.avg)} className="num">{m.avg}</Badge> : <span className="text-muted">—</span>}</td>
                  <td className="px-3 num">{m.passed}</td>
                  <td className="px-3 num">{m.open_tasks}</td>
                  <td className="px-3 text-muted text-[13px]">{m.last_active_date ? new Date(m.last_active_date).toLocaleDateString("he-IL") : "טרם"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Panel>
          <PanelHeader title="הקצאת אימון" sub="המשימה תופיע ללוח הבקרה של העובד ותסומן כבוצעה אוטומטית" />
          <div className="px-5 pb-5">
            <AssignForm
              users={active.filter((m) => m.role === "sales_rep" || m.role === "sales_manager").map((m) => ({ id: m.id, name: m.name, team: m.team }))}
              quizzes={d.quizzes.map((z) => ({ value: z.id, label: z.title }))}
              objections={OBJECTIONS.map((o) => ({ value: o.id, label: `״${o.text}״` }))}
              scripts={SCRIPTS.map((x) => ({ value: x.id, label: x.title }))}
              personas={PERSONAS.map((p) => ({ value: p.id, label: p.label }))}
              content={d.content.map((c) => ({ value: c.id, label: c.title }))}
            />
          </div>
        </Panel>

        <div className="space-y-5">
          <Panel>
            <PanelHeader title="הזמנת עובדים" />
            <div className="px-5 pb-5"><InviteForm teams={d.teams} canInviteManagers={s.role !== "sales_manager"} /></div>
            {d.invites.length > 0 && (
              <ul className="border-t border-line divide-y divide-line">
                {d.invites.map((i) => (
                  <li key={i.id} className="flex items-center justify-between gap-3 px-5 py-2.5 text-[14px]">
                    <span><span dir="ltr">{i.email}</span> <span className="text-muted">· {ROLE_LABEL[i.role]} · בתוקף עד {new Date(i.expires_at).toLocaleDateString("he-IL")}</span></span>
                    <span className="flex gap-1">
                    <CopyLink path={`/invite/${i.token}`} />
                    <form action={revokeInvite}><input type="hidden" name="id" value={i.id} /><Button variant="ghost" size="sm" type="submit">ביטול</Button></form>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel>
            <PanelHeader title="צוותים" />
            <ul className="px-5 space-y-1.5 text-[15px]">
              {d.teams.map((t) => <li key={t.id} className="flex justify-between"><span>{t.name}</span><span className="text-muted num">{t.n} עובדים</span></li>)}
            </ul>
            <form action={createTeam} className="flex gap-2 p-5">
              <label htmlFor="team-name" className="sr-only">שם צוות חדש</label>
              <Input id="team-name" name="name" placeholder="שם צוות חדש" required minLength={2} maxLength={60} />
              <Button type="submit" variant="secondary">הוספה</Button>
            </form>
          </Panel>
        </div>
      </div>

      <Panel className="mt-5">
        <PanelHeader title="משימות שהוקצו" />
        {d.assignments.length ? (
          <ul className="divide-y divide-line">
            {d.assignments.map((a) => (
              <li key={a.id} className="flex items-center gap-3 px-5 py-2.5 text-[15px]">
                <Badge tone={a.status === "done" ? "high" : "neutral"}>{a.status === "done" ? "בוצע" : "פתוח"}</Badge>
                <span className="flex-1 min-w-0 truncate"><b>{a.name}</b>: {a.title}</span>
                {a.due_date && <span className="text-[13px] text-muted">עד {new Date(a.due_date).toLocaleDateString("he-IL")}</span>}
                <form action={deleteAssignment}><input type="hidden" name="id" value={a.id} /><Button variant="ghost" size="sm" type="submit" aria-label={`מחיקת המשימה ${a.title}`}>מחיקה</Button></form>
              </li>
            ))}
          </ul>
        ) : <Empty title="עוד לא הוקצו משימות" />}
      </Panel>
    </>
  );
}
