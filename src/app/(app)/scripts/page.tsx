import Link from "next/link";
import { requireUser, asUser } from "@/lib/auth";
import { SCRIPTS, SCRIPT_TYPE_LABEL } from "@/content";
import type { CallScript } from "@/content/types";
import { INDUSTRY_LABEL } from "@/lib/sim/personas";
import { PageHeader, Panel, PanelHeader, Badge } from "@/components/ui";
import { ScriptGenerator } from "@/components/script-generator";
import { aiEnabled } from "@/lib/ai";

export const metadata = { title: "ספריית תסריטים" };

export default async function ScriptsPage() {
  const s = await requireUser();
  const custom = await asUser(s, (q) => q<{ id: string; data: CallScript & { source?: string }; created_at: string }>(
    "select id, data, created_at from custom_scripts order by created_at desc"));
  const [org] = await asUser(s, (q) => q<{ industry: string }>("select industry from organizations where id = $1", [s.orgId]));
  const groups = Object.entries(SCRIPT_TYPE_LABEL).map(([type, label]) => ({ type, label, items: SCRIPTS.filter((x) => x.type === type) }));

  return (
    <>
      <PageHeader title="ספריית תסריטי שיחה" sub="כל תסריט הוא עץ שיחה: בוחרים איך הלקוח הגיב, והתסריט ממשיך בהתאם." />
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-5 items-start">
        <div className="space-y-5">
          {custom.length > 0 && (
            <Panel>
              <PanelHeader title="תסריטים של החברה" />
              <ul className="divide-y divide-line">
                {custom.map((c) => (
                  <li key={c.id}>
                    <Link href={`/scripts/c-${c.id}`} className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-surface-2">
                      <div className="min-w-0">
                        <div className="font-semibold truncate">{c.data.title}</div>
                        <div className="text-[13px] text-muted">{SCRIPT_TYPE_LABEL[c.data.type]} · {INDUSTRY_LABEL[c.data.industry] ?? c.data.industry}</div>
                      </div>
                      <Badge tone={c.data.source === "claude" ? "primary" : "neutral"}>{c.data.source === "claude" ? "נוצר ב-AI" : "מתבנית"}</Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
          <Panel>
            <PanelHeader title="תסריטים מקצועיים" sub={`${SCRIPTS.length} תסריטים ב-12 סוגי שיחה`} />
            <div className="divide-y divide-line">
              {groups.map((g) => g.items.length > 0 && (
                <div key={g.type} className="px-5 py-3.5">
                  <div className="text-[13px] text-muted font-semibold mb-1.5">{g.label}</div>
                  <ul className="space-y-1">
                    {g.items.map((x) => (
                      <li key={x.id}>
                        <Link href={`/scripts/${x.id}`} className="flex items-center justify-between gap-3 rounded-[10px] -mx-2 px-2 py-1.5 hover:bg-surface-2">
                          <span className="font-semibold">{x.title}</span>
                          <span className="text-[13px] text-muted shrink-0">{INDUSTRY_LABEL[x.industry] ?? x.industry} · {x.nodes.length} שלבים</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </Panel>
        </div>
        <Panel className="p-5 lg:sticky lg:top-6">
          <h2 className="font-semibold text-[17px]">יצירת תסריט חדש</h2>
          <p className="text-sm text-muted mt-1">
            {aiEnabled() ? "Claude יבנה עץ שיחה מותאם לענף, למוצר ולקהל." : "AI לא מחובר: התסריט ייבנה מהתבנית הקרובה ויסומן ״מתבנית״. כדאי לעבור על הניסוחים."}
          </p>
          <ScriptGenerator defaultIndustry={org.industry} types={SCRIPT_TYPE_LABEL} />
        </Panel>
      </div>
    </>
  );
}
