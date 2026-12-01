import { notFound } from "next/navigation";
import { requireUser, asUser, isManager } from "@/lib/auth";
import { PrintButton } from "@/components/print-button";

export const metadata = { title: "תעודה" };

export default async function Certificate({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const s = await requireUser();
  const c = (await asUser(s, (q) => q<{ user_id: string; name: string; title: string; score: number; finished_at: string; org: string }>(
    `select a.user_id, u.name, z.title, a.score, a.finished_at, o.name as org from quiz_attempts a join quizzes z on z.id = a.quiz_id
     join users u on u.id = a.user_id join organizations o on o.id = a.org_id where a.id = $1 and a.passed`, [id])))[0];
  if (!c || (c.user_id !== s.userId && !isManager(s.role))) notFound();
  return (
    <main id="main" className="min-h-dvh grid place-items-center p-6 bg-bg">
      <div className="w-full max-w-[780px] aspect-[1.414] bg-surface border-[10px] border-primary-soft rounded-[6px] p-10 sm:p-14 flex flex-col justify-between text-center shadow-panel print:shadow-none">
        <div className="text-muted">{c.org}</div>
        <div>
          <div className="text-[15px] text-muted">תעודת הצלחה</div>
          <h1 className="text-[40px] sm:text-[52px] font-semibold mt-2">{c.name}</h1>
          <p className="text-lg mt-4">עבר/ה בהצלחה את המבחן <b>{c.title}</b></p>
          <p className="num text-muted mt-1">ציון {c.score} · {new Date(c.finished_at).toLocaleDateString("he-IL")}</p>
        </div>
        <div className="flex items-end justify-between text-sm text-muted">
          <span style={{ fontFamily: "var(--font-display)" }} className="font-semibold text-ink">Sales Mastery</span>
          <span dir="ltr">{id.slice(0, 8)}</span>
        </div>
      </div>
      <div className="mt-6 print:hidden"><PrintButton /></div>
    </main>
  );
}
