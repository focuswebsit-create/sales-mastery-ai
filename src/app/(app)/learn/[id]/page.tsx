import { notFound } from "next/navigation";
import { requireUser, asUser } from "@/lib/auth";
import { completeAssignments } from "@/lib/game";
import { PageHeader, Panel } from "@/components/ui";

export const metadata = { title: "תוכן הדרכה" };

export default async function LearnPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const s = await requireUser();
  const c = await asUser(s, async (q) => {
    const row = (await q<{ title: string; body: string; created_at: string }>("select title, body, created_at from training_content where id = $1", [id]))[0];
    if (row) await completeAssignments(q, s.userId, "content", id);
    return row;
  });
  if (!c) notFound();
  return (
    <>
      <PageHeader title={c.title} sub={`תוכן הדרכה של החברה · ${new Date(c.created_at).toLocaleDateString("he-IL")}`} />
      <Panel className="p-6 sm:p-8"><div className="max-w-[68ch] text-[17px] leading-[1.8] whitespace-pre-line">{c.body}</div></Panel>
    </>
  );
}
