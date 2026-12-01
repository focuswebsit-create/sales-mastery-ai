import Link from "next/link";
import { requireRole, asUser, MANAGER_ROLES } from "@/lib/auth";
import { TOPIC_LABEL } from "@/content";
import { PageHeader, Panel, PanelHeader, Button, Empty, Badge } from "@/components/ui";
import { QuizForm, QuestionForm, ContentForm } from "@/components/admin-forms";
import { deleteQuiz, deleteQuestion, deleteContent } from "@/app/actions/admin";

export const metadata = { title: "תוכן ומבחנים" };

export default async function ContentAdmin() {
  const s = await requireRole(MANAGER_ROLES);
  const d = await asUser(s, async (q) => ({
    quizzes: await q<{ id: string; title: string; n: number; pass_score: number; time_limit_sec: number | null; attempts: number }>(
      `select z.id, z.title, jsonb_array_length(z.question_ids)::int as n, z.pass_score, z.time_limit_sec,
        (select count(*)::int from quiz_attempts a where a.quiz_id = z.id and a.finished_at is not null) as attempts
       from quizzes z where z.org_id = $1 order by z.created_at desc`, [s.orgId]),
    questions: await q<{ id: string; data: { prompt: string; type: string; topic: string } }>("select id, data from custom_questions order by created_at desc"),
    content: await q<{ id: string; title: string; created_at: string }>("select id, title, created_at from training_content order by created_at desc"),
  }));
  const topics = Object.entries(TOPIC_LABEL).map(([value, label]) => ({ value, label }));

  return (
    <>
      <PageHeader title="תוכן ומבחנים" sub="יצירת מבחנים עם ציון מעבר, שאלות של החברה ותוכני הדרכה. לניהול תסריטים עברו לספריית התסריטים." action={<Link href="/scripts" className="text-sm text-primary font-semibold">לספריית התסריטים</Link>} />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Panel>
          <PanelHeader title="מבחן חדש" sub="השאלות נבחרות אקראית מהבנק לפי הנושאים" />
          <div className="px-5 pb-5"><QuizForm topics={topics} customCount={d.questions.length} /></div>
        </Panel>
        <Panel>
          <PanelHeader title="מבחני החברה" />
          {d.quizzes.length ? (
            <ul className="divide-y divide-line">
              {d.quizzes.map((z) => (
                <li key={z.id} className="flex items-center gap-3 px-5 py-3">
                  <Link href={`/quizzes/${z.id}`} className="flex-1 min-w-0 hover:text-primary">
                    <div className="font-semibold truncate">{z.title}</div>
                    <div className="text-[13px] text-muted">{z.n} שאלות · מעבר {z.pass_score}{z.time_limit_sec ? ` · ${z.time_limit_sec / 60} דק׳` : ""} · {z.attempts} ניסיונות</div>
                  </Link>
                  <form action={deleteQuiz}><input type="hidden" name="id" value={z.id} /><Button variant="ghost" size="sm" type="submit" aria-label={`מחיקת ${z.title}`}>מחיקה</Button></form>
                </li>
              ))}
            </ul>
          ) : <Empty title="עוד לא נוצרו מבחנים של החברה" body="המבחנים הכלליים זמינים לכל העובדים." />}
        </Panel>

        <Panel>
          <PanelHeader title="שאלה חדשה לבנק החברה" />
          <div className="px-5 pb-5"><QuestionForm topics={topics} /></div>
        </Panel>
        <Panel>
          <PanelHeader title="שאלות החברה" sub={`${d.questions.length} שאלות`} />
          {d.questions.length ? (
            <ul className="divide-y divide-line">
              {d.questions.map((qq) => (
                <li key={qq.id} className="flex items-center gap-3 px-5 py-3">
                  <Badge>{qq.data.type === "open" ? "פתוחה" : "אמריקאית"}</Badge>
                  <span className="flex-1 min-w-0 truncate">{qq.data.prompt}</span>
                  <form action={deleteQuestion}><input type="hidden" name="id" value={qq.id} /><Button variant="ghost" size="sm" type="submit" aria-label="מחיקת שאלה">מחיקה</Button></form>
                </li>
              ))}
            </ul>
          ) : <Empty title="אין עדיין שאלות של החברה" />}
        </Panel>

        <Panel>
          <PanelHeader title="תוכן הדרכה חדש" />
          <div className="px-5 pb-5"><ContentForm /></div>
        </Panel>
        <Panel>
          <PanelHeader title="תוכני הדרכה" />
          {d.content.length ? (
            <ul className="divide-y divide-line">
              {d.content.map((c) => (
                <li key={c.id} className="flex items-center gap-3 px-5 py-3">
                  <Link href={`/learn/${c.id}`} className="flex-1 min-w-0 font-semibold truncate hover:text-primary">{c.title}</Link>
                  <form action={deleteContent}><input type="hidden" name="id" value={c.id} /><Button variant="ghost" size="sm" type="submit" aria-label={`מחיקת ${c.title}`}>מחיקה</Button></form>
                </li>
              ))}
            </ul>
          ) : <Empty title="אין תוכני הדרכה" />}
        </Panel>
      </div>
    </>
  );
}
