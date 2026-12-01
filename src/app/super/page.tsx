import { redirect } from "next/navigation";
import { getSession, asUser } from "@/lib/auth";
import { logout } from "@/app/actions/auth";
import { PageHeader, Panel, Badge, Button } from "@/components/ui";
import { ThemeToggle } from "@/components/theme-toggle";
import { INDUSTRY_LABEL } from "@/lib/sim/personas";

export const metadata = { title: "ניהול מערכת" };

export default async function SuperPage() {
  const s = await getSession();
  if (!s) redirect("/login");
  if (s.role !== "super_admin") redirect("/dashboard");
  const orgs = await asUser(s, (q) => q<{ id: string; name: string; industry: string; is_demo: boolean; users: number; sims: number; created_at: string; cost: number }>(
    `select o.id, o.name, o.industry, o.is_demo, o.created_at,
      (select count(*)::int from users u where u.org_id = o.id) as users,
      (select count(*)::int from simulations s where s.org_id = o.id) as sims,
      (select coalesce(sum(cost_usd),0)::float from usage_counters c where c.org_id = o.id and c.day >= date_trunc('month', now())) as cost
     from organizations o order by o.created_at desc`));
  return (
    <main id="main" className="max-w-[1100px] mx-auto px-4 sm:px-8 py-8">
      <div className="flex justify-between items-center mb-6">
        <span className="font-semibold" style={{ fontFamily: "var(--font-display)" }}>Sales Mastery · ניהול מערכת</span>
        <div className="flex gap-1"><ThemeToggle /><form action={logout}><Button variant="ghost" size="sm" type="submit">התנתקות</Button></form></div>
      </div>
      <PageHeader title="חברות במערכת" sub={`${orgs.length} חברות. הנתונים של כל חברה מופרדים ברמת מסד הנתונים (RLS).`} />
      <Panel className="overflow-x-auto">
        <table className="w-full text-[15px] min-w-[640px]">
          <thead className="text-[13px] text-muted border-b border-line">
            <tr>
              <th className="text-start font-semibold px-5 py-3">חברה</th><th className="text-start font-semibold px-3">ענף</th>
              <th className="text-start font-semibold px-3">משתמשים</th><th className="text-start font-semibold px-3">סימולציות</th>
              <th className="text-start font-semibold px-3">עלות AI החודש</th><th className="text-start font-semibold px-3">נוצרה</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {orgs.map((o) => (
              <tr key={o.id}>
                <td className="px-5 py-3 font-semibold">{o.name} {o.is_demo && <Badge className="ms-1">הדגמה</Badge>}</td>
                <td className="px-3">{INDUSTRY_LABEL[o.industry] ?? o.industry}</td>
                <td className="px-3 num">{o.users}</td><td className="px-3 num">{o.sims}</td>
                <td className="px-3 num">${o.cost.toFixed(2)}</td>
                <td className="px-3 text-muted">{new Date(o.created_at).toLocaleDateString("he-IL")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
    </main>
  );
}
