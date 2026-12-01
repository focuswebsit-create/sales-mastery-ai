import Link from "next/link";
import { Timer, ClipboardCheck } from "lucide-react";
import { requireUser, asUser } from "@/lib/auth";
import { QUESTIONS } from "@/content";
import { PageHeader, Panel, PanelHeader, Badge, toneOf, Empty } from "@/components/ui";

export const metadata = { title: "מרכז מבחנים" };

export default async function QuizzesPage() {
  const s = await requireUser();
  const { quizzes, customCount } = await asUser(s, async (q) => ({
    quizzes: await q<{ id: string; org_id: string | null; title: string; description: string; n: number; time_limit_sec: number | null; pass_score: number; best: number | null; passed: boolean | null }>(
      `select z.id, z.org_id, z.title, z.description, jsonb_array_length(z.question_ids)::int as n, z.time_limit_sec, z.pass_score,
        (select max(score) from quiz_attempts a where a.quiz_id = z.id and a.user_id = $1 and a.finished_at is not null)::int as best,
        (select bool_or(passed) from quiz_attempts a where a.quiz_id = z.id and a.user_id = $1) as passed
       from quizzes z order by z.org_id is null, z.created_at`, [s.userId]),
    customCount: (await q<{ n: number }>("select count(*)::int as n from custom_questions"))[0].n,
  }));
  const company = quizzes.filter((z) => z.org_id);
  const global = quizzes.filter((z) => !z.org_id);
  const special = global.filter((z) => z.time_limit_sec || z.title.includes("תסריט"));
  const topics = global.filter((z) => !special.includes(z));

  return (
    <>
      <PageHeader title="מרכז מבחנים" sub={`בנק של ${QUESTIONS.length + customCount} שאלות: אמריקאיות, פתוחות, תרחישים, השלמת תסריטים, זיהוי טעויות ומבחנים בזמן.`} />
      {company.length > 0 && <QuizList title="מבחני החברה" items={company} />}
      <QuizList title="מבחנים מיוחדים" items={special} />
      <QuizList title="לפי נושא" items={topics} />
      {!quizzes.length && <Panel><Empty icon={<ClipboardCheck size={22} />} title="אין מבחנים זמינים" /></Panel>}
    </>
  );
}

function QuizList({ title, items }: { title: string; items: { id: string; title: string; description: string; n: number; time_limit_sec: number | null; pass_score: number; best: number | null; passed: boolean | null }[] }) {
  if (!items.length) return null;
  return (
    <Panel className="mb-5">
      <PanelHeader title={title} />
      <ul className="divide-y divide-line">
        {items.map((z) => (
          <li key={z.id}>
            <Link href={`/quizzes/${z.id}`} className="flex items-center gap-4 px-5 py-3.5 hover:bg-surface-2">
              <div className="flex-1 min-w-0">
                <div className="font-semibold">{z.title}</div>
                <div className="text-[13px] text-muted flex flex-wrap gap-x-3">
                  <span>{z.n} שאלות</span>
                  <span>ציון מעבר {z.pass_score}</span>
                  {z.time_limit_sec && <span className="inline-flex items-center gap-1"><Timer size={13} />{Math.round(z.time_limit_sec / 60)} דקות</span>}
                </div>
              </div>
              {z.best !== null ? (
                <Badge tone={z.passed ? "high" : toneOf(z.best)} className="num">{z.passed ? "עבר · " : ""}{z.best}</Badge>
              ) : <Badge>חדש</Badge>}
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
