import Link from "next/link";
import { Search } from "lucide-react";
import { requireUser, asUser } from "@/lib/auth";
import { OBJECTIONS, OBJ_CATEGORY_LABEL } from "@/content";
import { INDUSTRY_LABEL } from "@/lib/sim/personas";
import type { ObjectionCategory } from "@/content/types";
import { PageHeader, Panel, Badge, toneOf, Empty, Input, Select, Button, cn } from "@/components/ui";

export const metadata = { title: "מרכז התנגדויות" };

export default async function ObjectionsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const s = await requireUser();
  const sp = await searchParams;
  const qtext = (sp.q ?? "").trim();
  const cat = sp.category as ObjectionCategory | undefined;
  const ind = sp.industry;
  const best = await asUser(s, (q) => q<{ objection_id: string; best: number }>(
    "select objection_id, max(score)::int as best from objection_attempts where user_id = $1 group by objection_id", [s.userId]));
  const bestMap = new Map(best.map((b) => [b.objection_id, b.best]));

  const list = OBJECTIONS.filter((o) =>
    (!cat || o.category === cat) &&
    (!ind || o.industries.includes(ind as never)) &&
    (!qtext || o.text.includes(qtext) || o.hidden.some((h) => h.includes(qtext)) || o.recommended.includes(qtext)),
  );

  const cats = Object.entries(OBJ_CATEGORY_LABEL) as [ObjectionCategory, string][];
  const href = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const merged = { q: qtext || undefined, category: cat, industry: ind, ...patch };
    Object.entries(merged).forEach(([k, v]) => v && p.set(k, v));
    const str = p.toString();
    return `/objections${str ? `?${str}` : ""}`;
  };

  return (
    <>
      <PageHeader title="מרכז התנגדויות" sub={`${OBJECTIONS.length} התנגדויות עם מה שעשוי להסתתר מאחוריהן, מה לא לענות, תשובה מומלצת, דרכי טיפול חלופיות ותרגול. תרגלתם ${bestMap.size} מהן.`} />

      <form className="flex flex-col sm:flex-row gap-2 mb-4" role="search">
        <div className="relative flex-1">
          <Search size={18} className="absolute top-1/2 -translate-y-1/2 start-3 text-muted" aria-hidden />
          <label htmlFor="q" className="sr-only">חיפוש התנגדות</label>
          <Input id="q" name="q" defaultValue={qtext} placeholder="חיפוש, למשל: יקר, וואטסאפ, טרייד אין" className="ps-10" />
        </div>
        {cat && <input type="hidden" name="category" value={cat} />}
        <label htmlFor="industry" className="sr-only">ענף</label>
        <Select id="industry" name="industry" defaultValue={ind ?? ""} className="sm:w-48">
          <option value="">כל הענפים</option>
          {Object.entries(INDUSTRY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
        <Button type="submit" variant="secondary">סינון</Button>
      </form>

      <nav aria-label="קטגוריות" className="flex gap-1.5 overflow-x-auto pb-2 mb-4 scrollbar-thin">
        <Link href={href({ category: undefined })} className={cn("shrink-0 h-8 px-3 rounded-full text-sm font-semibold grid place-items-center border", !cat ? "bg-ink text-bg border-ink" : "border-line hover:bg-surface-2")}>הכל</Link>
        {cats.map(([k, v]) => (
          <Link key={k} href={href({ category: k })} aria-current={cat === k ? "true" : undefined}
            className={cn("shrink-0 h-8 px-3 rounded-full text-sm font-semibold grid place-items-center border", cat === k ? "bg-ink text-bg border-ink" : "border-line hover:bg-surface-2")}>{v}</Link>
        ))}
      </nav>

      <Panel>
        {list.length ? (
          <ul className="divide-y divide-line">
            {list.map((o) => {
              const b = bestMap.get(o.id);
              return (
                <li key={o.id}>
                  <Link href={`/objections/${o.id}`} className="flex items-center gap-4 px-5 py-3.5 hover:bg-surface-2">
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-[16px]">״{o.text}״</div>
                      <div className="text-[13px] text-muted mt-0.5 truncate">{OBJ_CATEGORY_LABEL[o.category]} · קושי {o.difficulty} · {o.industries.map((i) => INDUSTRY_LABEL[i] ?? i).join(", ")}</div>
                    </div>
                    {b !== undefined ? <Badge tone={toneOf(b)} className="num" title="הציון הטוב ביותר שלך">{b}</Badge> : <Badge>לא תורגל</Badge>}
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : <Empty title="לא נמצאו התנגדויות" body="נסו מילת חיפוש אחרת או הסירו את הסינון." />}
      </Panel>
    </>
  );
}
