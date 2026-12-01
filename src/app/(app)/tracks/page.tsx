import Link from "next/link";
import { requireUser, asUser } from "@/lib/auth";
import { TRACKS } from "@/content";
import { resolveTrack } from "@/lib/tracks";
import { PageHeader, Panel, Progress, Badge } from "@/components/ui";

export const metadata = { title: "מסלולי התמחות" };

export default async function TracksPage() {
  const s = await requireUser();
  const [org] = await asUser(s, (q) => q<{ industry: string }>("select industry from organizations where id = $1", [s.orgId]));
  const progress = await asUser(s, async (q) => Promise.all(TRACKS.map(async (t) => {
    const mods = await resolveTrack(q, s.userId, t);
    return { id: t.id, done: mods.filter((m) => m.done).length, total: mods.length };
  })));
  const sorted = [...TRACKS].sort((a, b) => (a.industry === org.industry ? -1 : b.industry === org.industry ? 1 : 0));
  return (
    <>
      <PageHeader title="מסלולי התמחות" sub="מסלולי אימון לפי ענף. כל מסלול משלב מבחנים, התנגדויות, תסריטים וסימולציות, לפי סדר מומלץ." />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {sorted.map((t) => {
          const p = progress.find((x) => x.id === t.id)!;
          const pct = Math.round((p.done / p.total) * 100);
          return (
            <Link key={t.id} href={`/tracks/${t.id}`} className="block group">
              <Panel className="p-5 h-full group-hover:border-primary/50 transition-colors">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-xl font-semibold">{t.title}</h2>
                  {t.industry === org.industry && <Badge tone="primary">הענף שלכם</Badge>}
                </div>
                <p className="text-[15px] text-muted mt-1.5">{t.summary}</p>
                <div className="mt-5 flex justify-between text-sm"><span>{p.done} מתוך {p.total} שלבים</span><span className="num font-semibold">{pct}%</span></div>
                <Progress value={pct} tone={pct === 100 ? "high" : "primary"} className="mt-1.5" label={`התקדמות במסלול ${t.title}`} />
              </Panel>
            </Link>
          );
        })}
      </div>
    </>
  );
}
