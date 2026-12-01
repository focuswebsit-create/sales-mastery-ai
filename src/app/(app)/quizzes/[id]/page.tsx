import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser, asUser } from "@/lib/auth";
import { resolveQuestions } from "@/lib/quiz";
import { startQuiz } from "@/app/actions/quiz";
import { TOPIC_LABEL, QTYPE_LABEL } from "@/content";
import { PageHeader, Panel, Button, Badge, toneOf, Stat } from "@/components/ui";

export const metadata = { title: "מבחן" };

export default async function QuizIntro({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { id } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const s = await requireUser();
  const data = await asUser(s, async (q) => {
    const quiz = (await q<{ id: string; title: string; description: string; question_ids: string[]; time_limit_sec: number | null; pass_score: number }>(
      "select id, title, description, question_ids, time_limit_sec, pass_score from quizzes where id = $1", [id]))[0];
    if (!quiz) return null;
    const qs = await resolveQuestions(q, quiz.question_ids);
    const attempts = await q<{ id: string; score: number | null; passed: boolean | null; finished_at: string | null; started_at: string }>(
      "select id, score, passed, finished_at, started_at from quiz_attempts where quiz_id = $1 and user_id = $2 order by started_at desc limit 10", [id, s.userId]);
    return { quiz, qs, attempts };
  });
  if (!data) notFound();
  const { quiz, qs, attempts } = data;
  const types = [...new Set(qs.map((x) => QTYPE_LABEL[x.type]))];
  const topics = [...new Set(qs.map((x) => TOPIC_LABEL[x.topic]))];
  const open = attempts.find((a) => !a.finished_at);

  return (
    <>
      <PageHeader title={quiz.title} sub={quiz.description} />
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-5 items-start">
        <Panel className="p-6">
          <div className="grid grid-cols-3 gap-4">
            <Stat label="שאלות" value={qs.length} />
            <Stat label="ציון מעבר" value={quiz.pass_score} />
            <Stat label="זמן" value={quiz.time_limit_sec ? `${Math.round(quiz.time_limit_sec / 60)} דק׳` : "ללא הגבלה"} />
          </div>
          <div className="mt-6 text-[15px] space-y-1.5">
            <p><span className="text-muted">סוגי שאלות: </span>{types.join(", ")}</p>
            <p><span className="text-muted">נושאים: </span>{topics.join(", ")}</p>
          </div>
          {quiz.time_limit_sec && <p className="mt-4 text-sm bg-sig-mid-soft rounded-[10px] px-3 py-2">המבחן מוגבל בזמן. כשהזמן נגמר, התשובות נשלחות אוטומטית.</p>}
          {sp.cooldown && <p role="status" className="mt-4 text-sm bg-surface-2 rounded-[10px] px-3 py-2">אפשר לנסות שוב 5 דקות אחרי ניסיון שלא עבר. בינתיים כדאי לעבור על ההסברים של הניסיון הקודם.</p>}
          <form action={startQuiz} className="mt-6">
            <input type="hidden" name="quizId" value={quiz.id} />
            <Button size="lg" type="submit" className="w-full sm:w-auto">{open ? "המשך המבחן" : attempts.length ? "ניסיון חדש" : "התחלת המבחן"}</Button>
          </form>
        </Panel>
        <Panel className="p-5">
          <h2 className="font-semibold mb-3">ניסיונות קודמים</h2>
          {attempts.filter((a) => a.finished_at).length ? (
            <ul className="space-y-2">
              {attempts.filter((a) => a.finished_at).map((a) => (
                <li key={a.id}>
                  <Link href={`/quizzes/attempt/${a.id}`} className="flex justify-between items-center hover:text-primary">
                    <span className="text-sm">{new Date(a.finished_at!).toLocaleDateString("he-IL")}</span>
                    <Badge tone={a.passed ? "high" : toneOf(a.score ?? 0)} className="num">{a.score}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted">עוד לא ניגשת למבחן הזה.</p>}
        </Panel>
      </div>
    </>
  );
}
