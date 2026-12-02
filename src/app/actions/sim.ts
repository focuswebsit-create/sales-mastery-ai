"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser, asUser, audit } from "@/lib/auth";
import { OBJECTIONS, objectionById } from "@/content";
import { initialState, openingLine, step, type SimState, type Turn } from "@/lib/sim/engine";
import { personaById, DEFAULT_PRODUCT, INDUSTRY_LABEL } from "@/lib/sim/personas";
import { scoreConversation } from "@/lib/sim/scoring";
import { enrichReport } from "@/lib/ai-report";
import { aiCustomerReply, aiEnabled, sanitizeUserText, MAX_INPUT_CHARS } from "@/lib/ai";
import { awardXp, grant, completeAssignments } from "@/lib/game";

const startSchema = z.object({
  persona: z.string().min(1).max(40),
  difficulty: z.coerce.number().int().min(1).max(5),
  industry: z.enum(["auto", "realestate", "insurance", "services", "b2b", "phone", "retail", "general"]),
  product: z.string().trim().max(200).optional().default(""),
  mode: z.enum(["chat", "voice"]).default("chat"),
  objection: z.string().max(20).optional().default(""),
});

export async function startSimulation(fd: FormData) {
  const s = await requireUser();
  const parsed = startSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) redirect("/simulator");
  const d = parsed.data;
  const persona = personaById(d.persona);
  const state = initialState(persona, d.difficulty);
  const seed = Date.now() % 997;
  const forced = d.objection ? objectionById(d.objection) : undefined;
  const opener = forced
    ? `${openingLine(persona, seed)} ${forced.text}`
    : openingLine(persona, seed);
  if (forced) state.raised.push({ category: forced.category, text: forced.text, keywords: forced.keywords, handled: false, objectionId: forced.id });
  const transcript: Turn[] = [{ speaker: "customer", text: opener, at: new Date().toISOString(), trust: state.trust }];
  const [row] = await asUser(s, (q) =>
    q<{ id: string }>(
      `insert into simulations (org_id, user_id, persona, difficulty, industry, product, objection_id, mode, transcript, state, engine)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) returning id`,
      [s.orgId, s.userId, persona.id, d.difficulty, d.industry, d.product || DEFAULT_PRODUCT[d.industry], forced?.id ?? null, d.mode,
        JSON.stringify(transcript), JSON.stringify(state), aiEnabled() ? "claude" : "demo"],
    ),
  );
  redirect(`/simulator/${row.id}`);
}

export interface SendResult {
  ok: boolean;
  error?: string;
  reply?: string;
  trust?: number;
  mood?: string;
  signals?: string[];
  ended?: boolean;
  outcome?: SimState["outcome"];
  objections?: { text: string; handled: boolean }[];
}

const UUID = /^[0-9a-f-]{36}$/i;

export async function sendRepMessage(simId: string, text: string): Promise<SendResult> {
  const s = await requireUser();
  if (!UUID.test(String(simId))) return { ok: false, error: "הסימולציה לא נמצאה" };
  const clean = sanitizeUserText(String(text ?? ""));
  if (!clean) return { ok: false, error: "ההודעה ריקה" };
  if (String(text).length > MAX_INPUT_CHARS) return { ok: false, error: `ההודעה ארוכה מדי (עד ${MAX_INPUT_CHARS} תווים)` };
  return asUser(s, async (q) => {
    const sim = (await q<{ id: string; persona: string; difficulty: number; industry: string; product: string; objection_id: string | null; status: string; transcript: Turn[]; state: SimState; customer_types: string; sales_process: string }>(
      `select s.id, s.persona, s.difficulty, s.industry, s.product, s.objection_id, s.status, s.transcript, s.state, o.customer_types, o.sales_process
       from simulations s join organizations o on o.id = s.org_id where s.id = $1 and s.user_id = $2 for update of s`,
      [simId, s.userId],
    ))[0];
    if (!sim) return { ok: false, error: "הסימולציה לא נמצאה" };
    if (sim.status !== "active") return { ok: false, error: "הסימולציה כבר הסתיימה" };
    if (sim.transcript.length > 80) return { ok: false, error: "הגעת למספר התורות המקסימלי. סיימו את השיחה לקבלת משוב." };

    const forced = sim.objection_id ? objectionById(sim.objection_id) : undefined;
    const res = step(sim.persona, sim.difficulty, sim.industry, sim.state, clean, OBJECTIONS, forced);
    let reply = res.reply;

    if (aiEnabled()) {
      const persona = personaById(sim.persona);
      const pending = res.state.raised.find((r) => !r.handled);
      const ai = await aiCustomerReply(q, { orgId: s.orgId!, userId: s.userId }, {
        personaLabel: persona.label, personaDescription: persona.description, customerName: persona.name,
        industry: INDUSTRY_LABEL[sim.industry] ?? sim.industry, product: sim.product, difficulty: sim.difficulty,
        orgContext: [sim.customer_types && `סוגי לקוחות: ${sim.customer_types}`, sim.sales_process && `תהליך מכירה: ${sim.sales_process}`].filter(Boolean).join("\n"),
        trust: res.state.trust, pendingObjection: pending?.text, hiddenObjection: persona.hidden?.reveal,
        hiddenRevealed: res.state.hiddenRevealed,
        outcomeHint: res.state.outcome === "won" ? "agree" : res.state.outcome === "lost" ? "leave" : "continue",
        history: sim.transcript, repText: clean,
      });
      if (ai) reply = ai; // state machine keeps scoring logic deterministic and transparent
    }

    const now = new Date().toISOString();
    const transcript: Turn[] = [...sim.transcript, { speaker: "rep", text: clean, at: now }, { speaker: "customer", text: reply, at: now, trust: res.state.trust }];
    await q("update simulations set transcript = $2, state = $3 where id = $1", [sim.id, JSON.stringify(transcript), JSON.stringify(res.state)]);
    const { customerMood } = await import("@/lib/sim/engine");
    return {
      ok: true, reply, trust: res.state.trust, mood: customerMood(res.state.trust), signals: res.signals,
      ended: res.state.outcome !== null, outcome: res.state.outcome,
      objections: res.state.raised.map((r) => ({ text: r.text, handled: r.handled })),
    };
  });
}

export async function endSimulation(simId: string) {
  const s = await requireUser();
  if (!UUID.test(String(simId))) redirect("/simulator");
  await asUser(s, async (q) => {
    const sim = (await q<{ id: string; persona: string; difficulty: number; industry: string; product: string; status: string; transcript: Turn[]; state: SimState; engine: string; objection_id: string | null }>(
      "select id, persona, difficulty, industry, product, status, transcript, state, engine, objection_id from simulations where id = $1 and user_id = $2 for update", [simId, s.userId],
    ))[0];
    if (!sim || sim.status !== "active") return;
    const repTurns = sim.transcript.filter((t) => t.speaker === "rep").length;
    if (repTurns === 0) {
      await q("update simulations set status = 'abandoned', ended_at = now() where id = $1", [sim.id]);
      return;
    }
    const base = scoreConversation(sim.transcript, sim.state, sim.engine === "claude" ? "claude+heuristic" : "demo");
    const report = await enrichReport(q, { orgId: s.orgId!, userId: s.userId }, base, sim.transcript,
      `סימולציה: לקוח מסוג ${personaById(sim.persona).label}, דרגת קושי ${sim.difficulty}, ענף ${INDUSTRY_LABEL[sim.industry] ?? sim.industry}, מוצר: ${sim.product}.`);
    await q("update simulations set status = 'completed', score = $2, report = $3, ended_at = now() where id = $1", [sim.id, report.overall, JSON.stringify(report)]);
    const orgId = s.orgId!;
    await awardXp(q, orgId, s.userId, 10 + Math.round(report.overall / 2) + (sim.state.outcome === "won" ? 15 : 0), "סימולציה");
    await grant(q, orgId, s.userId, "first_sim");
    if (report.overall >= 80) await grant(q, orgId, s.userId, "sim_80");
    if (sim.state.outcome === "won") {
      await grant(q, orgId, s.userId, "sim_won");
      if (sim.difficulty === 5) await grant(q, orgId, s.userId, "expert_win");
      if (sim.persona === "angry") await grant(q, orgId, s.userId, "angry_tamer");
    }
    await completeAssignments(q, s.userId, "simulation", `${sim.persona}:${sim.difficulty}`);
    await completeAssignments(q, s.userId, "simulation", sim.persona);
  });
  redirect(`/simulator/${simId}`);
}

export async function deleteSimulation(fd: FormData) {
  const s = await requireUser();
  const id = String(fd.get("id"));
  if (!UUID.test(id)) redirect("/simulator/history");
  await asUser(s, (q) => q("delete from simulations where id = $1 and user_id = $2", [id, s.userId]));
  await audit(s, "simulation.delete", "simulation", { id });
  redirect("/simulator/history");
}
