import "server-only";
import type { Query } from "./db";
import { questionById, TOPIC_LABEL } from "@/content";
import type { QuizQuestion, QuizTopic } from "@/content/types";
import { keywordHits } from "./sim/analyze";

/** Resolve question ids: "q-###" from the built-in bank, "c-<uuid>" from the tenant's custom bank. */
export async function resolveQuestions(q: Query, ids: string[]): Promise<QuizQuestion[]> {
  const custom = ids.filter((i) => i.startsWith("c-")).map((i) => i.slice(2));
  const rows = custom.length
    ? await q<{ id: string; data: QuizQuestion }>("select id, data from custom_questions where id = any($1::uuid[])", [custom])
    : [];
  const cmap = new Map(rows.map((r) => [`c-${r.id}`, { ...r.data, id: `c-${r.id}` }]));
  return ids.map((i) => (i.startsWith("c-") ? cmap.get(i) : questionById(i))).filter(Boolean) as QuizQuestion[];
}

export type PublicQuestion = Omit<QuizQuestion, "correctIndex" | "explanation" | "rubric"> & { optionMap?: number[] };

/** Deterministic PRNG seeded by the attempt id, so order is stable on reload but differs per attempt. */
export function seeded(seed: string) {
  let h = 2166136261;
  for (const ch of seed) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 1_000_000) / 1_000_000; };
}
function shuffled<T>(arr: T[], rnd: () => number) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/** Strip answers and shuffle question + option order for an attempt. Answers are stored as ORIGINAL option indices. */
export function publicQuestions(qs: QuizQuestion[], attemptId: string): PublicQuestion[] {
  const rnd = seeded(attemptId);
  return shuffled(qs, rnd).map((q) => {
    const { correctIndex, explanation, rubric, ...rest } = q;
    void correctIndex; void explanation; void rubric;
    if (!q.options) return rest;
    const order = shuffled(q.options.map((_, i) => i), rnd);
    return { ...rest, options: order.map((i) => q.options![i]), optionMap: order };
  });
}

export interface GradedItem {
  id: string;
  correct: boolean;
  points: number; // 0..1
  answer: string | number | null;
  feedback?: string;
}

export function gradeQuestion(q: QuizQuestion, answer: unknown): GradedItem {
  if (q.type === "open") {
    const text = typeof answer === "string" ? answer : "";
    const rubric = q.rubric ?? [];
    const met = rubric.filter((r) => keywordHits(text, r.keywords).length > 0);
    const points = rubric.length ? met.length / rubric.length : 0;
    const missing = rubric.filter((r) => !met.includes(r));
    return {
      id: q.id, correct: points >= 0.6, points, answer: text,
      feedback: rubric.length
        ? `כיסית ${met.length} מתוך ${rubric.length} נקודות מפתח.${missing.length ? " חסר: " + missing.map((m) => m.point).join("; ") : ""}`
        : undefined,
    };
  }
  const idx = typeof answer === "number" ? answer : answer === undefined || answer === null || answer === "" ? null : Number(answer);
  const correct = idx !== null && idx === q.correctIndex;
  return { id: q.id, correct, points: correct ? 1 : 0, answer: idx };
}

export function studyPlan(questions: QuizQuestion[], graded: GradedItem[]) {
  const byTopic = new Map<QuizTopic, { total: number; got: number }>();
  questions.forEach((q, i) => {
    const e = byTopic.get(q.topic) ?? { total: 0, got: 0 };
    e.total++; e.got += graded[i].points;
    byTopic.set(q.topic, e);
  });
  return [...byTopic.entries()]
    .map(([topic, v]) => ({ topic, label: TOPIC_LABEL[topic], pct: Math.round((v.got / v.total) * 100) }))
    .sort((a, b) => a.pct - b.pct);
}
