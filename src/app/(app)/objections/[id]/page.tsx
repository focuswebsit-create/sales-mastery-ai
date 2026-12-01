import { notFound } from "next/navigation";
import { MessagesSquare } from "lucide-react";
import { requireUser, asUser } from "@/lib/auth";
import { objectionById, OBJ_CATEGORY_LABEL, OBJECTIONS } from "@/content";
import { INDUSTRY_LABEL } from "@/lib/sim/personas";
import { PageHeader, Panel, PanelHeader, LinkButton, Badge, toneOf } from "@/components/ui";
import { ObjectionPractice } from "@/components/objection-practice";
import type { ObjectionCategory } from "@/content/types";

const PERSONA_FOR: Record<ObjectionCategory, string> = {
  price: "price_only", stall: "hesitant", trust: "distrust", authority: "hidden", communication: "rushed",
  competition: "comparer", need: "skeptic", timing: "hesitant", financing: "budget", product: "skeptic",
};

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const o = objectionById((await params).id);
  return { title: o ? `״${o.text}״` : "התנגדות" };
}

export default async function ObjectionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const o = objectionById(id);
  if (!o) notFound();
  const s = await requireUser();
  const attempts = await asUser(s, (q) => q<{ score: number; created_at: string; answer: string }>(
    "select score, created_at, answer from objection_attempts where user_id = $1 and objection_id = $2 order by created_at desc limit 5", [s.userId, o.id]));
  const idx = OBJECTIONS.findIndex((x) => x.id === o.id);
  const next = OBJECTIONS[(idx + 1) % OBJECTIONS.length];

  return (
    <>
      <PageHeader
        title={`״${o.text}״`}
        sub={`${OBJ_CATEGORY_LABEL[o.category]} · קושי ${o.difficulty} מתוך 5 · ${o.industries.map((i) => INDUSTRY_LABEL[i] ?? i).join(", ")}`}
        action={<>
          <LinkButton href={`/simulator?objection=${o.id}&persona=${PERSONA_FOR[o.category]}&difficulty=${Math.min(5, o.difficulty)}&industry=${o.industries.find((i) => i !== "general") ?? "general"}`}>
            <MessagesSquare size={18} />תרגול מול לקוח וירטואלי
          </LinkButton>
          <LinkButton href={`/objections/${next.id}`} variant="secondary">להתנגדות הבאה</LinkButton>
        </>}
      />

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-5 items-start">
        <div className="space-y-5">
          <Panel>
            <PanelHeader title="מה עשוי להסתתר מאחוריה" />
            <ul className="px-5 pb-5 space-y-1.5 list-disc ps-10 marker:text-muted">{o.hidden.map((h, i) => <li key={i}>{h}</li>)}</ul>
          </Panel>
          <Panel>
            <PanelHeader title="תשובה מקצועית מומלצת" />
            <p className="px-5 pb-5 text-[17px] leading-relaxed">{o.recommended}</p>
          </Panel>
          <Panel>
            <PanelHeader title="מה לא כדאי לענות" />
            <ul className="px-5 pb-5 space-y-2">{o.avoid.map((a, i) => <li key={i} className="flex gap-2"><span className="text-sig-low font-semibold shrink-0" aria-hidden>✕</span><span>{a}</span></li>)}</ul>
          </Panel>
          <Panel>
            <PanelHeader title="שלוש דרכי טיפול חלופיות" />
            <div className="px-5 pb-5 grid grid-cols-1 md:grid-cols-3 gap-3">
              {o.alternatives.map((a, i) => (
                <div key={i} className="rounded-[12px] bg-surface-2 p-4">
                  <div className="font-semibold">{a.title}</div>
                  <p className="text-[15px] mt-1.5">{a.text}</p>
                </div>
              ))}
            </div>
          </Panel>
          <Panel>
            <PanelHeader title="שאלות לבירור ההתנגדות" />
            <ul className="px-5 pb-5 space-y-2">{o.questions.map((q, i) => <li key={i} className="bg-primary-soft text-ink rounded-[10px] px-3 py-2">{q}</li>)}</ul>
          </Panel>
          <Panel>
            <PanelHeader title="דוגמה לשיחה מלאה" />
            <ol className="px-5 pb-5 space-y-2.5">
              {o.dialog.map((d, i) => (
                <li key={i} className={d.speaker === "rep" ? "flex justify-start" : "flex justify-end"}>
                  <p className={d.speaker === "rep" ? "max-w-[85%] bg-primary-soft rounded-2xl rounded-ss-md px-3.5 py-2" : "max-w-[85%] bg-surface-2 rounded-2xl rounded-se-md px-3.5 py-2"}>
                    <span className="block text-[12px] text-muted font-semibold">{d.speaker === "rep" ? "איש מכירות" : "לקוח"}</span>{d.text}
                  </p>
                </li>
              ))}
            </ol>
          </Panel>
        </div>

        <div className="space-y-5 lg:sticky lg:top-6">
          <Panel id="practice" className="p-5">
            <h2 className="font-semibold text-[17px]">תרגול: מה הייתם עונים?</h2>
            <p className="text-sm text-muted mt-1">כתבו את התשובה שלכם לפני שאתם מסתכלים על התשובה המומלצת.</p>
            <ObjectionPractice objectionId={o.id} />
          </Panel>
          {attempts.length > 0 && (
            <Panel>
              <PanelHeader title="הניסיונות שלך" />
              <ul className="px-5 pb-5 space-y-3">
                {attempts.map((a, i) => (
                  <li key={i} className="flex gap-3 items-start">
                    <Badge tone={toneOf(a.score)} className="num shrink-0">{a.score}</Badge>
                    <p className="text-[14px] text-muted line-clamp-2">{a.answer}</p>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>
      </div>
    </>
  );
}
