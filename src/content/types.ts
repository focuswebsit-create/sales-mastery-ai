// Shared content schemas for Sales Mastery AI seed content.

export type Industry = "general" | "auto" | "realestate" | "insurance" | "services" | "b2b" | "phone" | "retail";

export type ObjectionCategory =
  | "price" | "stall" | "trust" | "authority" | "communication"
  | "competition" | "need" | "timing" | "financing" | "product";

export interface Objection {
  id: string;                 // e.g. "obj-001"
  text: string;               // the objection as the customer says it, in Hebrew
  category: ObjectionCategory;
  industries: Industry[];
  difficulty: 1 | 2 | 3 | 4 | 5;
  hidden: string[];           // what may be hiding behind it (2-4)
  avoid: string[];            // what NOT to answer (2-3)
  recommended: string;        // recommended professional response
  alternatives: { title: string; text: string }[]; // exactly 3
  questions: string[];        // clarifying questions (3)
  dialog: { speaker: "rep" | "customer"; text: string }[]; // full example 6-10 turns
  keywords: string[];         // Hebrew words/stems a good answer tends to include (for scoring)
}

export type QuizTopic =
  | "opening" | "discovery" | "listening" | "trust" | "value" | "objections" | "negotiation"
  | "closing" | "followup" | "auto" | "realestate" | "phone" | "ethics" | "b2b";

export type QuizType = "mcq" | "scenario" | "script_completion" | "error_spotting" | "open";

export interface QuizQuestion {
  id: string;                 // e.g. "q-001"
  topic: QuizTopic;
  difficulty: 1 | 2 | 3 | 4 | 5;
  type: QuizType;
  prompt: string;
  scenario?: string;          // for scenario / error_spotting / script_completion
  options?: string[];         // 4 options for all types except "open"
  correctIndex?: number;      // index into options
  explanation: string;        // why the correct answer is right
  rubric?: { point: string; keywords: string[] }[]; // only for "open": 2-4 key points
}

export type ScriptType =
  | "inbound_lead" | "cold_call" | "meeting_setup" | "followup" | "no_answer"
  | "after_quote" | "after_meeting" | "closing" | "negotiation" | "upsell" | "retention" | "whatsapp";

export interface ScriptNode {
  id: string;
  text: string;               // what the rep says (or WhatsApp message text)
  tip?: string;               // coaching tip
  options: { label: string; next: string | null }[]; // customer responses; null = end
}

export interface CallScript {
  id: string;
  type: ScriptType;
  title: string;
  industry: Industry;
  description: string;
  goal: string;
  start: string;              // id of starting node
  nodes: ScriptNode[];
}
