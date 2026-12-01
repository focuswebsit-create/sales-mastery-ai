import Link from "next/link";
import { requireUser, asUser } from "@/lib/auth";
import { sttEnabled } from "@/lib/ai";
import { PageHeader, Panel, PanelHeader, Badge, toneOf, Empty } from "@/components/ui";
import { AnalysisForm } from "@/components/analysis-form";

export const metadata = { title: "ניתוח שיחות" };

export default async function AnalysisPage() {
  const s = await requireUser();
  const rows = await asUser(s, (q) => q<{ id: string; title: string; score: number; source: string; created_at: string }>(
    "select id, title, score, source, created_at from call_analyses where user_id = $1 order by created_at desc limit 50", [s.userId]));
  return (
    <>
      <PageHeader title="ניתוח שיחות אמיתיות" sub="מעלים הקלטה או מדביקים תמלול של שיחה, ומקבלים ניתוח: יחס דיבור, התנגדויות, שאלות שלא נשאלו, ניסוחים לשיפור ומשימות אימון." />
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-5 items-start">
        <Panel className="p-5 sm:p-6">
          <AnalysisForm sttOn={sttEnabled()} />
        </Panel>
        <Panel>
          <PanelHeader title="ניתוחים קודמים" />
          {rows.length ? (
            <ul className="divide-y divide-line">
              {rows.map((r) => (
                <li key={r.id}>
                  <Link href={`/analysis/${r.id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-surface-2">
                    <div className="min-w-0">
                      <div className="font-semibold truncate">{r.title}</div>
                      <div className="text-[13px] text-muted">{new Date(r.created_at).toLocaleDateString("he-IL")} · {r.source === "audio" ? "הקלטה" : "תמלול"}</div>
                    </div>
                    <Badge tone={toneOf(r.score)} className="num">{r.score}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          ) : <Empty title="עוד אין ניתוחים" body="הניתוח הראשון יופיע כאן." />}
        </Panel>
      </div>
    </>
  );
}
