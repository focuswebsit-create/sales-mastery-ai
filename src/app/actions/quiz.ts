"use server";
import { redirect } from "next/navigation";
import { requireUser, asUser } from "@/lib/auth";
import { resolveQuestions, gradeQuestion, studyPlan } from "@/lib/quiz";
import { awardXp, grant, completeAssignments } from "@/lib/game";

export async function startQuiz(fd: FormData) {
  const s = await requireUser();
  const quizId = String(fd.get("quizId"));
  if (!/^[0-9a-f-]{36}$/i.test(quizId)) redirect("/quizzes");
  const id = await asUser(s, async (q) => {
    const quiz = (await q<{ id: string }>("select id from quizzes where id = $1", [quizId]))[0];
    if (!quiz) return null;
    // resume an unfinished attempt if one exists
    const open = (await q<{ id: string }>("select id from quiz_attempts where user_id = $1 and quiz_id = $2 and finished_at is null order by started_at desc limit 1", [s.userId, quizId]))[0];
    if (open) return open.id;
    const recentFail = (await q("select 1 from quiz_attempts where user_id = $1 and quiz_id = $2 and passed = false and finished_at > now() - interval '5 minutes' limit 1", [s.userId, quizId])).length;
    if (recentFail) return "cooldown";
    const [a] = await q<{ id: string }>("insert into quiz_attempts (org_id, user_id, quiz_id) values ($1,$2,$3) returning id", [s.orgId, s.userId, quizId]);
    return a.id;
  });
  if (!id) redirect("/quizzes");
  if (id === "cooldown") redirect(`/quizzes/${quizId}?cooldown=1`);
  redirect(`/quizzes/attempt/${id}`);
}

export async function submitQuiz(attemptId: string, answers: Record<string, string | number | null>) {
  const s = await requireUser();
  if (!/^[0-9a-f-]{36}$/i.test(String(attemptId))) redirect("/quizzes");
  if (answers && typeof answers === "object") {
    for (const k of Object.keys(answers)) { const v = answers[k]; if (typeof v === "string" && v.length > 4000) answers[k] = v.slice(0, 4000); }
  } else answers = {};
  await asUser(s, async (q) => {
    const a = (await q<{ id: string; quiz_id: string; finished_at: string | null; started_at: string; question_ids: string[]; pass_score: number; time_limit_sec: number | null }>(
      `select a.id, a.quiz_id, a.finished_at, a.started_at, z.question_ids, z.pass_score, z.time_limit_sec
       from quiz_attempts a join quizzes z on z.id = a.quiz_id where a.id = $1 and a.user_id = $2 for update of a`, [attemptId, s.userId]))[0];
    if (!a || a.finished_at) return;
    const questions = await resolveQuestions(q, a.question_ids);
    const graded = questions.map((qq) => gradeQuestion(qq, answers?.[qq.id]));
    const score = questions.length ? Math.round((graded.reduce((x, g) => x + g.points, 0) / questions.length) * 100) : 0;
    const elapsed = Math.round((Date.now() - new Date(a.started_at).getTime()) / 1000);
    const overtime = a.time_limit_sec ? elapsed > a.time_limit_sec + 30 : false;
    const passed = score >= a.pass_score && !overtime;
    const plan = studyPlan(questions, graded);
    await q("update quiz_attempts set answers = $2, score = $3, passed = $4, result = $5, finished_at = now() where id = $1",
      [a.id, JSON.stringify(answers ?? {}), score, passed, JSON.stringify({ graded, plan, elapsed, overtime })]);
    await awardXp(q, s.orgId!, s.userId, 10 + Math.round(score / 5) + (passed ? 20 : 0), "מבחן");
    if (passed) await grant(q, s.orgId!, s.userId, "quiz_pass");
    if (score === 100) await grant(q, s.orgId!, s.userId, "quiz_100");
    if (passed) await completeAssignments(q, s.userId, "quiz", a.quiz_id);
  });
  redirect(`/quizzes/attempt/${attemptId}`);
}
