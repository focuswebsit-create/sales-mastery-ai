import { notFound } from "next/navigation";
import { requireUser, asUser, isManager } from "@/lib/auth";
import { parseTranscript } from "@/lib/transcript";
import type { Report } from "@/lib/sim/scoring";
import { ReportView, Transcript } from "@/components/report-view";
import { PageHeader, Panel, PanelHeader, Button, LinkButton } from "@/components/ui";
import { deleteAnalysis } from "@/app/actions/analysis";
import { OBJECTIONS } from "@/content";
import { PERSONAS } from "@/lib/sim/personas";

export const metadata = { title: "ניתוח שיחה" };

const DRILL: Record<string, { persona: string; text: string }> = {
  opening: { persona: "rushed", text: "סימולציה מול לקוח שממהר: לתרגל פתיחה קצרה עם בקשת רשות" },
  discovery: { persona: "hidden", text: "סימולציה מול לקוחה עם התנגדויות נסתרות: חמש שאלות פתוחות לפני פתרון" },
  listening: { persona: "angry", text: "סימולציה מול לקוחה עצבנית: שיקוף לפני תשובה" },
  trust: { persona: "distrust", text: "סימולציה מול לקוחה שלא סומכת: שקיפות במקום שכנוע" },
  value: { persona: "price_only", text: "סימולציה מול מחפש מחיר: לבנות ערך לפני מספרים" },
  objections: { persona: "skeptic", text: "סימולציה מול סקפטי: הכר, שאל ורק אז ענה" },
  negotiation: { persona: "comparer", text: "סימולציה מול משווה מתחרים: לא לוותר בלי תמורה" },
  closing: { persona: "ready", text: "סימולציה מול לקוח מוכן: להציע צעד הבא ברור" },
};

export default async function AnalysisDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const s = await requireUser();
  const row = (await asUser(s, (q) => q<{ id: string; user_id: string; title: string; source: string; transcript: string; report: Report & { labeled?: boolean }; created_at: string }>(
    "select * from call_analyses where id = $1", [id])))[0];
  if (!row || (row.user_id !== s.userId && !isManager(s.role))) notFound();
  const { turns } = parseTranscript(row.transcript);
  const weakest = [...row.report.categories].sort((a, b) => a.score - b.score).slice(0, 3);
  const objHits = OBJECTIONS.filter((o) => row.report.objections.some((x) => x.text.includes(o.text.slice(0, 8)))).slice(0, 3);

  return (
    <>
      <PageHeader title={row.title} sub={`${new Date(row.created_at).toLocaleString("he-IL", { dateStyle: "medium", timeStyle: "short" })} · ${row.source === "audio" ? "הקלטה (האודיו לא נשמר)" : "תמלול"}`}
        action={row.user_id === s.userId ? (
          <form action={deleteAnalysis}><input type="hidden" name="id" value={row.id} /><Button variant="secondary" type="submit">מחיקת הניתוח והתמלול</Button></form>
        ) : undefined} />
      {row.report.labeled === false && (
        <p className="mb-4 text-sm bg-sig-mid-soft rounded-[10px] px-3 py-2">לא זוהו תוויות דוברים, ולכן ההפרדה בין איש המכירות ללקוח משוערת (שורות מתחלפות). הציונים פחות מדויקים.</p>
      )}
      <ReportView report={row.report} />
      <Panel className="mt-5">
        <PanelHeader title="משימות אימון מהשיחה הזו" sub="נבנו לפי שלוש המיומנויות החלשות בשיחה" />
        <ul className="px-5 pb-5 space-y-2.5">
          {weakest.map((c) => {
            const d = DRILL[c.key];
            const p = PERSONAS.find((x) => x.id === d.persona)!;
            return (
              <li key={c.key} className="flex flex-wrap items-center justify-between gap-3 bg-surface-2 rounded-[12px] px-4 py-3">
                <span><b>{c.label}</b> ({c.score}): {d.text}</span>
                <LinkButton href={`/simulator?persona=${p.id}&difficulty=2`} size="sm" variant="soft">לתרגול</LinkButton>
              </li>
            );
          })}
          {objHits.map((o) => (
            <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 bg-surface-2 rounded-[12px] px-4 py-3">
              <span>התנגדות שעלתה בשיחה: <b>״{o.text}״</b></span>
              <LinkButton href={`/objections/${o.id}`} size="sm" variant="soft">לתשובה המומלצת</LinkButton>
            </li>
          ))}
        </ul>
      </Panel>
      <Panel className="mt-5">
        <PanelHeader title="התמלול" />
        <div className="px-5 pb-5"><Transcript turns={turns} customerName="לקוח" /></div>
      </Panel>
    </>
  );
}
