import { notFound } from "next/navigation";
import { requireUser, asUser, isManager } from "@/lib/auth";
import { resolveQuestions, publicQuestions, type GradedItem } from "@/lib/quiz";
import { QuizTaker } from "@/components/quiz-taker";
import { PageHeader, Panel, PanelHeader, ScoreDial, Badge, LinkButton, Progress, toneOf } from "@/components/ui";
import { QTYPE_LABEL } from "@/content";

export const metadata = { title: "מבחן" };

export default async function AttemptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const s = await requireUser();
  const data = await asUser(s, async (q) => {
    const a = (await q<{ id: string; user_id: string; quiz_id: string; title: string; question_ids: string[]; time_limit_sec: number | null; pass_score: number; started_at: string; finished_at: string | null; score: number | null; passed: boolean | null; answers: Record<string, string | number | null>; result: { graded: GradedItem[]; plan: { topic: string; label: string; pct: number }[]; elapsed: number; overtime: boolean } | null }>(
      `select a.*, z.title, z.question_ids, z.time_limit_sec, z.pass_score from quiz_attempts a join quizzes z on z.id = a.quiz_id where a.id = $1`, [id]))[0];
    if (!a) return null;
    const qs = await resolveQuestions(q, a.question_ids);
    return { a, qs };
  });
  if (!data || (data.a.user_id !== s.userId && !isManager(s.role))) notFound();
  const { a, qs } = data;

  if (!a.finished_at) {
    if (a.user_id !== s.userId) notFound();
    const deadline = a.time_limit_sec ? new Date(a.started_at).getTime() + a.time_limit_sec * 1000 : null;
    return (
      <>
        <h1 className="text-[24px] font-semibold mb-4">{a.title}</h1>
        <QuizTaker attemptId={a.id} questions={publicQuestions(qs, a.id)} deadline={deadline} />
      </>
    );
  }

  const r = a.result!;
  return (
    <>
      <PageHeader title={`תוצאות: ${a.title}`} action={<><LinkButton href={`/quizzes/${a.quiz_id}`}>ניסיון נוסף</LinkButton><LinkButton href="/quizzes" variant="secondary">לכל המבחנים</LinkButton></>} />
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-5 items-start">
        <Panel className="p-6 flex flex-col sm:flex-row items-center gap-6">
          <ScoreDial score={a.score ?? 0} size={140} />
          <div>
            <Badge tone={a.passed ? "high" : "low"}>{a.passed ? "עברת את המבחן" : r.overtime ? "חריגה מהזמן" : "לא עברת הפעם"}</Badge>
            <p className="mt-2 text-[15px]">ציון מעבר {a.pass_score}. ענית נכון על {r.graded.filter((g) => g.correct).length} מתוך {qs.length} שאלות, תוך {Math.floor(r.elapsed / 60)}:{String(r.elapsed % 60).padStart(2, "0")} דקות.</p>
          </div>
        </Panel>
        <Panel>
          <PanelHeader title="תוכנית לימוד אישית" sub="לפי הנושאים שבהם איבדת הכי הרבה נקודות" />
          <ul className="px-5 pb-5 space-y-3">
            {r.plan.map((p) => (
              <li key={p.topic}>
                <div className="flex justify-between text-[15px]"><span>{p.label}</span><span className="num font-semibold">{p.pct}%</span></div>
                <Progress value={p.pct} tone={toneOf(p.pct)} className="mt-1" label={p.label} />              </li>
            ))}
          </ul>
          {r.plan[0] && r.plan[0].pct < 75 && (
            <p className="px-5 pb-5 text-sm text-muted">כדאי להתחיל ב<b className="text-ink">{r.plan[0].label}</b>: חזרו על המבחן בנושא הזה ותרגלו התנגדויות קשורות.</p>
          )}
        </Panel>
      </div>

      <Panel className="mt-5">
        <PanelHeader title="תשובות והסברים" />
        <ol className="divide-y divide-line">
          {qs.map((qq, i) => {
            const g = r.graded[i];
            return (
              <li key={qq.id} className="px-5 py-4">
                <div className="flex items-start gap-3">
                  <Badge tone={g.correct ? "high" : g.points > 0 ? "mid" : "low"} className="shrink-0 mt-0.5">{g.correct ? "נכון" : g.points > 0 ? "חלקי" : "שגוי"}</Badge>
                  <div className="min-w-0">
                    <div className="text-[13px] text-muted">{i + 1}. {QTYPE_LABEL[qq.type]}</div>
                    {qq.scenario && <p className="text-[15px] bg-surface-2 rounded-[10px] px-3 py-2 my-1.5 whitespace-pre-line">{qq.scenario}</p>}
                    <p className="font-semibold">{qq.prompt}</p>
                    {qq.options ? (
                      <ul className="mt-2 space-y-1 text-[15px]">
                        {qq.options.map((o, oi) => (
                          <li key={oi} className={oi === qq.correctIndex ? "text-sig-high-ink font-semibold" : oi === g.answer ? "text-sig-low-ink line-through" : "text-muted"}>
                            {oi === qq.correctIndex ? "✓ " : oi === g.answer ? "✕ " : "• "}{o}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <div className="mt-2 text-[15px]">
                        <div className="text-muted text-[13px]">התשובה שלך:</div>
                        <p className="whitespace-pre-line">{String(g.answer || "—")}</p>
                        {g.feedback && <p className="text-[14px] mt-1">{g.feedback}</p>}
                      </div>
                    )}
                    <p className="text-[14px] text-muted mt-2"><b className="text-ink">הסבר: </b>{qq.explanation}</p>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </Panel>
    </>
  );
}
