"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser, asUser, audit, isManager } from "@/lib/auth";
import { SCRIPTS, SCRIPT_TYPE_LABEL } from "@/content";
import type { CallScript, ScriptType } from "@/content/types";
import { aiJson } from "@/lib/ai";
import { INDUSTRY_LABEL } from "@/lib/sim/personas";
import { awardXp, completeAssignments } from "@/lib/game";

const genSchema = z.object({
  type: z.enum(Object.keys(SCRIPT_TYPE_LABEL) as [ScriptType, ...ScriptType[]]),
  industry: z.enum(["auto", "realestate", "insurance", "services", "b2b", "phone", "retail", "general"]),
  product: z.string().trim().min(2, "נא לתאר את המוצר").max(200),
  audience: z.string().trim().max(200).optional().default(""),
});

export type GenState = { error?: string } | undefined;

const SCRIPT_SCHEMA = {
  type: "object",
  required: ["title", "description", "goal", "start", "nodes"],
  properties: {
    title: { type: "string" }, description: { type: "string" }, goal: { type: "string" }, start: { type: "string" },
    nodes: {
      type: "array", minItems: 4, maxItems: 14,
      items: {
        type: "object", required: ["id", "text", "options"],
        properties: {
          id: { type: "string" }, text: { type: "string" }, tip: { type: "string" },
          options: { type: "array", minItems: 1, maxItems: 4, items: { type: "object", required: ["label", "next"],
            properties: { label: { type: "string" }, next: { type: ["string", "null"] } } } },
        },
      },
    },
  },
};

function validScript(x: unknown): x is CallScript {
  const s = x as CallScript;
  if (!s || typeof s.title !== "string" || !Array.isArray(s.nodes) || !s.nodes.length) return false;
  const ids = new Set(s.nodes.map((n) => n.id));
  return ids.has(s.start) && s.nodes.every((n) => typeof n.text === "string" && Array.isArray(n.options) &&
    n.options.every((o) => typeof o.label === "string" && (o.next === null || ids.has(o.next))));
}

/** Template adaptation used when no AI provider is configured. Clearly labelled as such. */
function adaptTemplate(type: ScriptType, industry: string, product: string, audience: string): CallScript {
  const base = SCRIPTS.find((s) => s.type === type && s.industry === industry) ?? SCRIPTS.find((s) => s.type === type) ?? SCRIPTS[0];
  const copy: CallScript = JSON.parse(JSON.stringify(base));
  copy.id = "";
  copy.industry = industry as CallScript["industry"];
  copy.title = `${SCRIPT_TYPE_LABEL[type]}: ${product}`;
  copy.description = `מבוסס על התבנית ״${base.title}״, מותאם ל${product}${audience ? ` עבור ${audience}` : ""}. נוצר מתבנית (ללא AI): כדאי לעבור על הניסוחים.`;
  copy.nodes = copy.nodes.map((n, i) => (i === 0 && !n.text.includes(product) ? { ...n, tip: `${n.tip ? n.tip + " " : ""}התאימו את הפתיחה ל${product}.` } : n));
  return copy;
}

export async function generateScript(_: GenState, fd: FormData): Promise<GenState> {
  const s = await requireUser();
  const parsed = genSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  const id = await asUser(s, async (q) => {
    let script: CallScript | null = null;
    let source = "template";
    const example = SCRIPTS.find((x) => x.type === d.type) ?? SCRIPTS[0];
    const ai = await aiJson<CallScript>(q, { orgId: s.orgId!, userId: s.userId },
      `אתה מאמן מכירות ישראלי בכיר. צור תסריט שיחה אינטראקטיבי בעברית מדוברת, בסגנון מכירה ייעוצית, ללא לחץ או הטעיה.
סוג: ${SCRIPT_TYPE_LABEL[d.type]}. ענף: ${INDUSTRY_LABEL[d.industry]}.
8-12 צמתים, 2-4 תגובות לקוח לכל צומת. next מפנה ל-id קיים של צומת, או null לסיום. start הוא id של הצומת הראשון.
דוגמה לסגנון: ${JSON.stringify({ ...example, nodes: example.nodes.slice(0, 2) })}`,
      `מוצר: ${d.product}. קהל יעד: ${d.audience || "לא צוין"}`, 8000, SCRIPT_SCHEMA);
    if (ai && validScript(ai)) {
      script = { ...ai, id: "", type: d.type, industry: d.industry };
      source = "claude";
    } else {
      script = adaptTemplate(d.type, d.industry, d.product, d.audience);
    }
    const [row] = await q<{ id: string }>("insert into custom_scripts (org_id, data, created_by) values ($1,$2,$3) returning id",
      [s.orgId, JSON.stringify({ ...script, source }), s.userId]);
    return row.id;
  });
  await audit(s, "script.create", "custom_script", { id });
  redirect(`/scripts/c-${id}`);
}

export async function deleteScript(fd: FormData) {
  const s = await requireUser();
  const id = String(fd.get("id"));
  if (!/^[0-9a-f-]{36}$/i.test(id)) redirect("/scripts");
  await asUser(s, (q) => isManager(s.role)
    ? q("delete from custom_scripts where id = $1", [id])
    : q("delete from custom_scripts where id = $1 and created_by = $2", [id, s.userId]));
  await audit(s, "script.delete", "custom_script", { id });
  redirect("/scripts");
}

export async function scriptCompleted(scriptId: string) {
  const s = await requireUser();
  const id = String(scriptId ?? "");
  const builtIn = SCRIPTS.some((x) => x.id === id);
  const customId = id.startsWith("c-") ? id.slice(2) : "";
  if (!builtIn && !/^[0-9a-f-]{36}$/i.test(customId)) return;
  await asUser(s, async (q) => {
    if (!builtIn && !(await q("select 1 from custom_scripts where id = $1", [customId])).length) return; // RLS limits to own org
    await awardXp(q, s.orgId!, s.userId, 5, "תרגול תסריט");
    await q("insert into audit_log (org_id, user_id, action, entity) values ($1,$2,'script.complete',$3)", [s.orgId, s.userId, scriptId.slice(0, 80)]);
    await completeAssignments(q, s.userId, "script", scriptId);
  });
}
