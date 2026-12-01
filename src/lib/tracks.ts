import "server-only";
import type { Query } from "./db";
import { OBJECTIONS, SCRIPTS, TOPIC_LABEL, type Track } from "@/content";
import type { QuizTopic } from "@/content/types";

export interface ResolvedModule { title: string; note: string; kind: string; href: string; done: boolean }

export async function resolveTrack(q: Query, userId: string, track: Track): Promise<ResolvedModule[]> {
  const out: ResolvedModule[] = [];
  for (const m of track.modules) {
    let href = "/dashboard";
    let done = false;
    if (m.kind === "quiz") {
      const topic = m.ref.split(":")[1] as QuizTopic;
      const quiz = (await q<{ id: string }>("select id from quizzes where org_id is null and title = $1 limit 1", [TOPIC_LABEL[topic]]))[0];
      if (quiz) {
        href = `/quizzes/${quiz.id}`;
        done = (await q("select 1 from quiz_attempts where user_id = $1 and quiz_id = $2 and passed limit 1", [userId, quiz.id])).length > 0;
      }
    } else if (m.kind === "objection") {
      const [mode, val] = m.ref.split(":");
      const ids = OBJECTIONS.filter((o) => (mode === "category" ? o.category === val : o.text.includes(val) || o.hidden.some((h) => h.includes(val)) || o.recommended.includes(val))).map((o) => o.id);
      href = mode === "category" ? `/objections?category=${val}` : `/objections?q=${encodeURIComponent(val)}`;
      const [r] = await q<{ n: number }>("select count(*)::int as n from objection_attempts where user_id = $1 and score >= 70 and objection_id = any($2::text[])", [userId, ids]);
      done = r.n >= 2;
    } else if (m.kind === "simulation") {
      const [persona, industry, diff] = m.ref.split(":");
      href = `/simulator?persona=${persona}&industry=${industry}&difficulty=${diff}`;
      done = (await q("select 1 from simulations where user_id = $1 and persona = $2 and difficulty >= $3 and score >= 70 limit 1", [userId, persona, Number(diff)])).length > 0;
    } else if (m.kind === "script") {
      const [, type, industry] = m.ref.split(":");
      const sc = SCRIPTS.find((x) => x.type === type && (!industry || x.industry === industry)) ?? SCRIPTS.find((x) => x.type === type);
      if (sc) {
        href = `/scripts/${sc.id}`;
        done = (await q("select 1 from audit_log where user_id = $1 and action = 'script.complete' and entity = $2 limit 1", [userId, sc.id])).length > 0;
      }
    }
    out.push({ title: m.title, note: m.note, kind: m.kind, href, done });
  }
  return out;
}
