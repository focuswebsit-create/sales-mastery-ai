import { notFound } from "next/navigation";
import { requireUser, asUser, isManager } from "@/lib/auth";
import { personaById, INDUSTRY_LABEL } from "@/lib/sim/personas";
import type { SimState, Turn } from "@/lib/sim/engine";
import type { Report } from "@/lib/sim/scoring";
import { SimChat } from "@/components/sim-chat";
import { ReportView, Transcript } from "@/components/report-view";
import { PageHeader, Panel, PanelHeader, LinkButton, Empty } from "@/components/ui";
import { MAX_INPUT_CHARS } from "@/lib/ai";

export const metadata = { title: "סימולציה" };

export default async function SimPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const s = await requireUser();
  const sim = (await asUser(s, (q) =>
    q<{ id: string; user_id: string; persona: string; difficulty: number; industry: string; product: string; mode: "chat" | "voice"; status: string; transcript: Turn[]; state: SimState; report: Report | null; engine: string; user_name: string }>(
      `select s.*, u.name as user_name from simulations s join users u on u.id = s.user_id where s.id = $1`, [id],
    ),
  ))[0];
  if (!sim || (sim.user_id !== s.userId && !isManager(s.role))) notFound();
  const p = personaById(sim.persona);

  if (sim.status === "active" && sim.user_id === s.userId) {
    return (
      <>
        <h1 className="sr-only">סימולציה מול {p.label}</h1>
        <SimChat
          simId={sim.id} customerName={p.name} personaLabel={p.label} difficulty={sim.difficulty}
          initial={sim.transcript.map((t) => ({ speaker: t.speaker, text: t.text }))}
          initialTrust={sim.state.trust} initialObjections={sim.state.raised.map((r) => ({ text: r.text, handled: r.handled }))}
          mode={sim.mode} maxChars={MAX_INPUT_CHARS}
          engineLabel={sim.engine === "claude" ? "תגובות הלקוח: Claude · ניקוד: כללים שקופים" : "מנוע הדגמה מבוסס כללים"}
        />
      </>
    );
  }

  return (
    <>
      <PageHeader
        title={`משוב: ${p.label}`}
        sub={`${INDUSTRY_LABEL[sim.industry] ?? sim.industry} · דרגה ${sim.difficulty} · ${sim.product}${sim.user_id !== s.userId ? ` · ${sim.user_name}` : ""}`}
        action={<>
          <LinkButton href={`/simulator?persona=${sim.persona}&difficulty=${sim.difficulty}&industry=${sim.industry}`}>לתרגל שוב</LinkButton>
          <LinkButton href="/simulator" variant="secondary">לקוח אחר</LinkButton>
        </>}
      />
      {sim.report ? <ReportView report={sim.report} /> : <Panel><Empty title="אין דוח לשיחה הזו" body="השיחה הסתיימה בלי הודעות, ולכן אין מה לנתח." /></Panel>}
      <Panel className="mt-5">
        <PanelHeader title="תמלול השיחה" />
        <div className="px-5 pb-5"><Transcript turns={sim.transcript} customerName={p.name} /></div>
      </Panel>
      {sim.engine === "demo-seed" && <p className="text-[13px] text-muted mt-3">נתוני הדגמה</p>}
    </>
  );
}
