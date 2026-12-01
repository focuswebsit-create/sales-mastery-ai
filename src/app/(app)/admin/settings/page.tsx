import { requireRole, asUser, MANAGER_ROLES } from "@/lib/auth";
import { aiEnabled, AI_MODEL, sttEnabled } from "@/lib/ai";
import { dbKind } from "@/lib/db";
import { PageHeader, Panel, PanelHeader, Button, Input, Label, Stat, Badge } from "@/components/ui";
import { CompanyForm } from "@/components/admin-forms";
import { purgeRecordings } from "@/app/actions/admin";

export const metadata = { title: "הגדרות חברה" };

const ACTION_LABEL: Record<string, string> = {
  login: "התחברות", "org.create": "יצירת חברה", "org.update": "עדכון הגדרות", "invite.create": "הזמנת עובד", "invite.revoke": "ביטול הזמנה",
  "invite.accept": "הצטרפות עובד", "user.update": "עדכון עובד", "team.create": "יצירת צוות", "assignment.create": "הקצאת אימון",
  "quiz.create": "יצירת מבחן", "quiz.delete": "מחיקת מבחן", "question.create": "הוספת שאלה", "content.create": "תוכן הדרכה",
  "script.create": "יצירת תסריט", "script.delete": "מחיקת תסריט", "script.complete": "תרגול תסריט", "report.export": "ייצוא דוח",
  "call_analysis.create": "ניתוח שיחה", "call_analysis.delete": "מחיקת ניתוח", "call_analysis.purge": "מחיקת תמלולים", "simulation.delete": "מחיקת סימולציה",
};

export default async function SettingsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const s = await requireRole(MANAGER_ROLES);
  const sp = await searchParams;
  const isAdmin = s.role === "company_admin" || s.role === "super_admin";
  const d = await asUser(s, async (q) => ({
    org: (await q<{ name: string; industry: string; products: string; customer_types: string; sales_process: string }>("select name, industry, products, customer_types, sales_process from organizations where id = $1", [s.orgId]))[0],
    usage: (await q<{ calls: number; tin: number; tout: number; cost: number }>(
      "select coalesce(sum(ai_calls),0)::int as calls, coalesce(sum(input_tokens),0)::int as tin, coalesce(sum(output_tokens),0)::int as tout, coalesce(sum(cost_usd),0)::float as cost from usage_counters where day >= date_trunc('month', now())"))[0],
    audit: await q<{ action: string; created_at: string; name: string | null; entity: string | null }>(
      "select a.action, a.created_at, u.name, a.entity from audit_log a left join users u on u.id = a.user_id where a.action <> 'script.complete' order by a.created_at desc limit 40"),
    calls: (await q<{ n: number }>("select count(*)::int as n from call_analyses"))[0].n,
  }));
  const kind = await dbKind();

  return (
    <>
      <PageHeader title="הגדרות חברה" sub={isAdmin ? "המידע כאן מתאים את הסימולטור, התסריטים והמאמן למוצרים ולתהליך המכירה שלכם." : "צפייה בלבד. רק מנהל חברה יכול לערוך."} />
      {sp.welcome && <p role="status" className="mb-5 bg-primary-soft rounded-[12px] px-4 py-3 text-[15px]"><b>החשבון נוצר.</b> ספרו לנו על המוצרים ועל תהליך המכירה, ואחר כך הזמינו את הצוות בעמוד ״צוות ועובדים״.</p>}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-5 items-start">
        <Panel>
          <PanelHeader title="פרופיל החברה" />
          <div className="px-5 pb-5"><CompanyForm org={d.org} readOnly={!isAdmin} /></div>
        </Panel>
        <div className="space-y-5">
          <Panel>
            <PanelHeader title="AI ועלויות" sub="החודש הנוכחי" />
            <div className="px-5 pb-5 space-y-4">
              <div className="flex flex-wrap gap-2">
                <Badge tone={aiEnabled() ? "high" : "mid"}>{aiEnabled() ? `Claude פעיל (${AI_MODEL})` : "AI לא מחובר: מנוע הדגמה"}</Badge>
                <Badge tone={sttEnabled() ? "high" : "mid"}>{sttEnabled() ? "תמלול פעיל" : "תמלול לא מחובר"}</Badge>
                <Badge tone={kind === "postgres" ? "high" : "mid"}>{kind === "postgres" ? "מסד נתונים: Postgres" : "מסד נתונים מקומי (פיתוח)"}</Badge>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <Stat label="קריאות AI" value={d.usage.calls.toLocaleString("he-IL")} />
                <Stat label="עלות משוערת" value={`$${d.usage.cost.toFixed(2)}`} />
                <Stat label="טוקנים נכנסים" value={d.usage.tin.toLocaleString("he-IL")} />
                <Stat label="טוקנים יוצאים" value={d.usage.tout.toLocaleString("he-IL")} />
              </div>
              <p className="text-[13px] text-muted">מגבלה של {process.env.AI_DAILY_CALLS_PER_USER || 200} קריאות AI ליום לכל משתמש. העלות מחושבת לפי מחירון שמוגדר במשתני הסביבה, והיא הערכה בלבד.</p>
            </div>
          </Panel>
          <Panel>
            <PanelHeader title="פרטיות ומחיקת הקלטות" />
            <div className="px-5 pb-5 text-[14px] space-y-3">
              <p>קובצי אודיו לא נשמרים אף פעם: הם מתומללים ונמחקים מהזיכרון. נשמרים רק התמלול והניתוח ({d.calls} ניתוחים כרגע).</p>
              {sp.purged !== undefined && <p role="status" className="text-sig-high-ink font-semibold">נמחקו {sp.purged} ניתוחים.</p>}
              {isAdmin && (
                <form action={purgeRecordings} className="flex items-end gap-2">
                  <div className="flex-1">
                    <Label htmlFor="days" hint="0 = מחיקת הכל">מחיקת תמלולים ישנים מ- (ימים)</Label>
                    <Input id="days" name="days" type="number" min={0} max={3650} defaultValue={90} />
                  </div>
                  <Button type="submit" variant="danger">מחיקה</Button>
                </form>
              )}
            </div>
          </Panel>
        </div>

        <Panel className="lg:col-span-2">
          <PanelHeader title="יומן פעולות רגישות" sub="40 הפעולות האחרונות בחשבון" />
          <ul className="divide-y divide-line text-[14px]">
            {d.audit.map((a, i) => (
              <li key={i} className="flex justify-between gap-3 px-5 py-2">
                <span><b>{a.name ?? "מערכת"}</b> · {ACTION_LABEL[a.action] ?? a.action}</span>
                <span className="text-muted num">{new Date(a.created_at).toLocaleString("he-IL", { dateStyle: "short", timeStyle: "short" })}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  );
}
