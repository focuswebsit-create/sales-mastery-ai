import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, Circle } from "lucide-react";
import { requireUser, asUser } from "@/lib/auth";
import { TRACKS } from "@/content";
import { resolveTrack } from "@/lib/tracks";
import { PageHeader, Panel, Progress, LinkButton } from "@/components/ui";

export const metadata = { title: "מסלול התמחות" };
const KIND: Record<string, string> = { quiz: "מבחן", objection: "התנגדויות", simulation: "סימולציה", script: "תסריט" };
const DONE_RULE: Record<string, string> = { quiz: "עוברים את המבחן", objection: "שני תרגולים בציון 70+", simulation: "ציון 70+ בדרגה הזו ומעלה", script: "מגיעים לסוף התסריט" };

export default async function TrackPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = TRACKS.find((x) => x.id === id);
  if (!t) notFound();
  const s = await requireUser();
  const mods = await asUser(s, (q) => resolveTrack(q, s.userId, t));
  const done = mods.filter((m) => m.done).length;
  const nextIdx = mods.findIndex((m) => !m.done);
  return (
    <>
      <PageHeader title={`מסלול ${t.title}`} sub={t.summary} action={<LinkButton href="/tracks" variant="secondary">לכל המסלולים</LinkButton>} />
      <Panel className="p-5 mb-5">
        <div className="flex justify-between text-[15px]"><span>{done} מתוך {mods.length} שלבים הושלמו</span><span className="num font-semibold">{Math.round((done / mods.length) * 100)}%</span></div>
        <Progress value={(done / mods.length) * 100} tone={done === mods.length ? "high" : "primary"} className="mt-2" label="התקדמות במסלול" />
      </Panel>
      <Panel>
        <ol className="divide-y divide-line">
          {mods.map((m, i) => (
            <li key={i}>
              <Link href={m.href} className="flex items-center gap-4 px-5 py-4 hover:bg-surface-2">
                <span className={m.done ? "text-sig-high-ink" : i === nextIdx ? "text-primary" : "text-muted"}>{m.done ? <CheckCircle2 size={22} aria-label="הושלם" /> : <Circle size={22} aria-label="טרם הושלם" />}</span>
                <span className="num text-muted w-5">{i + 1}</span>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold">{m.title} <span className="text-[13px] text-muted font-normal">· {KIND[m.kind]}</span></div>
                  <div className="text-[13px] text-muted">{m.note}. להשלמה: {DONE_RULE[m.kind]}.</div>
                </div>
                {i === nextIdx && <span className="text-sm font-semibold text-primary shrink-0">הבא בתור</span>}
              </Link>
            </li>
          ))}
        </ol>
      </Panel>
    </>
  );
}
