import Link from "next/link";
import { MessagesSquare } from "lucide-react";
import { requireUser, asUser } from "@/lib/auth";
import { personaById } from "@/lib/sim/personas";
import { PageHeader, Panel, Badge, toneOf, Empty, LinkButton } from "@/components/ui";

export const metadata = { title: "היסטוריית סימולציות" };

export default async function History() {
  const s = await requireUser();
  const rows = await asUser(s, (q) =>
    q<{ id: string; persona: string; difficulty: number; score: number | null; status: string; created_at: string; engine: string }>(
      "select id, persona, difficulty, score, status, created_at, engine from simulations where user_id = $1 and status <> 'abandoned' order by created_at desc limit 100", [s.userId]),
  );
  return (
    <>
      <PageHeader title="היסטוריית סימולציות" action={<LinkButton href="/simulator">סימולציה חדשה</LinkButton>} />
      <Panel>
        {rows.length ? (
          <ul className="divide-y divide-line">
            {rows.map((r) => (
              <li key={r.id}>
                <Link href={`/simulator/${r.id}`} className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-surface-2">
                  <div>
                    <div className="font-semibold">{personaById(r.persona).label} <span className="text-muted font-normal">· דרגה {r.difficulty}</span></div>
                    <div className="text-[13px] text-muted">{new Date(r.created_at).toLocaleString("he-IL", { dateStyle: "short", timeStyle: "short" })}{r.engine === "demo-seed" ? " · נתוני הדגמה" : ""}</div>
                  </div>
                  {r.status === "active" ? <Badge tone="primary">בתהליך</Badge> : <Badge tone={toneOf(r.score ?? 0)} className="num">{r.score}</Badge>}
                </Link>
              </li>
            ))}
          </ul>
        ) : <Empty icon={<MessagesSquare size={22} />} title="עוד אין סימולציות" action={<LinkButton href="/simulator">להתחיל</LinkButton>} />}
      </Panel>
    </>
  );
}
