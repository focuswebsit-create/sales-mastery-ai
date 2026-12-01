"use server";
import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireRole, asUser, audit, MANAGER_ROLES, type Role } from "@/lib/auth";
import { sys } from "@/lib/db";
import { QUESTIONS } from "@/content";
import type { QuizTopic } from "@/content/types";

export type AdminState = { error?: string; ok?: string; link?: string } | undefined;
const ADMIN_ONLY: Role[] = ["company_admin", "super_admin"];
const uuid = z.string().regex(/^[0-9a-f-]{36}$/i);

function canAssignRole(actor: Role, target: string) {
  if (actor === "company_admin" || actor === "super_admin") return ["company_admin", "sales_manager", "sales_rep"].includes(target);
  if (actor === "sales_manager") return target === "sales_rep";
  return false;
}

export async function inviteUser(_: AdminState, fd: FormData): Promise<AdminState> {
  const s = await requireRole(MANAGER_ROLES);
  const p = z.object({
    email: z.string().trim().toLowerCase().email("אימייל לא תקין"),
    role: z.enum(["company_admin", "sales_manager", "sales_rep"]),
    team_id: z.string().optional(),
  }).safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0].message };
  if (!canAssignRole(s.role, p.data.role)) return { error: "אין לך הרשאה להזמין בתפקיד הזה" };
  const token = crypto.randomBytes(24).toString("base64url");
  // email is globally unique, so check across all tenants (privileged, returns only a boolean)
  if ((await sys("select 1 from users where email = $1", [p.data.email])).length) return { error: "כבר קיים משתמש עם האימייל הזה במערכת" };
  const res = await asUser(s, async (q) => {
    if ((await q("select 1 from invitations where email = $1 and accepted_at is null and expires_at > now()", [p.data.email])).length) return "dup";
    let team: string | null = null;
    if (p.data.team_id && uuid.safeParse(p.data.team_id).success) {
      team = (await q<{ id: string }>("select id from teams where id = $1", [p.data.team_id]))[0]?.id ?? null; // RLS: own org only
    }
    await q("insert into invitations (org_id, email, role, team_id, token, created_by) values ($1,$2,$3,$4,$5,$6)",
      [s.orgId, p.data.email, p.data.role, team, token, s.userId]);
    return "ok";
  });
  if (res === "dup") return { error: "כבר נשלחה הזמנה פתוחה לאימייל הזה. אפשר להעתיק אותה מרשימת ההזמנות." };
  await audit(s, "invite.create", "invitation", { email: p.data.email, role: p.data.role });
  revalidatePath("/admin");
  return { ok: "ההזמנה נוצרה. שליחת אימייל אוטומטית לא מחוברת, לכן העתיקו את הקישור ושלחו לעובד.", link: `/invite/${token}` };
}

export async function revokeInvite(fd: FormData) {
  const s = await requireRole(MANAGER_ROLES);
  const id = uuid.parse(fd.get("id"));
  await asUser(s, (q) => q("delete from invitations where id = $1 and accepted_at is null", [id]));
  await audit(s, "invite.revoke", "invitation", { id });
  revalidatePath("/admin");
}

export async function createTeam(fd: FormData) {
  const s = await requireRole(MANAGER_ROLES);
  const name = z.string().trim().min(2).max(60).parse(fd.get("name"));
  await asUser(s, (q) => q("insert into teams (org_id, name) values ($1,$2)", [s.orgId, name]));
  await audit(s, "team.create", "team", { name });
  revalidatePath("/admin");
}

export async function updateMember(fd: FormData) {
  const s = await requireRole(MANAGER_ROLES);
  const id = uuid.parse(fd.get("id"));
  const role = String(fd.get("role") ?? "");
  const team = String(fd.get("team_id") ?? "");
  const active = fd.get("is_active") === "on";
  if (id === s.userId && (!active || (role && role !== s.role))) redirect(`/admin/users/${id}?err=self`);
  await asUser(s, async (q) => {
    const target = (await q<{ role: Role }>("select role from users where id = $1", [id]))[0];
    if (!target) return;
    if (s.role === "sales_manager" && target.role !== "sales_rep") return; // managers manage reps only
    const newRole = role && canAssignRole(s.role, role) ? role : target.role;
    if (target.role === "company_admin" && (newRole !== "company_admin" || !active)) {
      const [c] = await q<{ n: number }>("select count(*)::int as n from users where role = 'company_admin' and is_active and id <> $1", [id]);
      if (c.n === 0) return; // never leave the company without an active admin
    }
    const teamOk = uuid.safeParse(team).success && (await q("select 1 from teams where id = $1", [team])).length > 0;
    await q("update users set role = $2, team_id = $3, is_active = $4 where id = $1", [id, newRole, teamOk ? team : null, active]);
  });
  await audit(s, "user.update", "user", { id, role, active });
  revalidatePath(`/admin/users/${id}`);
  redirect(`/admin/users/${id}?saved=1`);
}

const assignSchema = z.object({
  kind: z.enum(["simulation", "quiz", "objection", "script", "content"]),
  ref: z.string().min(1).max(120),
  title: z.string().trim().min(2).max(120),
  due_date: z.string().optional(),
});

export async function assignTraining(_: AdminState, fd: FormData): Promise<AdminState> {
  const s = await requireRole(MANAGER_ROLES);
  const p = assignSchema.safeParse(Object.fromEntries(fd));
  const users = fd.getAll("users").map(String).filter((u) => uuid.safeParse(u).success);
  if (!p.success) return { error: "נא למלא את כל השדות" };
  if (!users.length) return { error: "בחרו לפחות עובד אחד" };
  const d = p.data;
  const due = d.due_date && /^\d{4}-\d{2}-\d{2}$/.test(d.due_date) ? d.due_date : null;
  const n = await asUser(s, async (q) => {
    const valid = await q<{ id: string }>("select id from users where id = any($1::uuid[]) and is_active", [users]);
    for (const u of valid) {
      await q("insert into assignments (org_id, assigned_by, user_id, kind, ref, title, due_date) values ($1,$2,$3,$4,$5,$6,$7)",
        [s.orgId, s.userId, u.id, d.kind, d.ref, d.title, due]);
    }
    return valid.length;
  });
  await audit(s, "assignment.create", "assignment", { kind: d.kind, ref: d.ref, users: n });
  revalidatePath("/admin");
  return { ok: `האימון הוקצה ל-${n} עובדים` };
}

export async function deleteAssignment(fd: FormData) {
  const s = await requireRole(MANAGER_ROLES);
  const id = uuid.parse(fd.get("id"));
  await asUser(s, (q) => q("delete from assignments where id = $1", [id]));
  revalidatePath("/admin");
}

const quizSchema = z.object({
  title: z.string().trim().min(2, "נא לתת שם למבחן").max(100),
  description: z.string().trim().max(300).optional().default(""),
  pass_score: z.coerce.number().int().min(1).max(100),
  time_limit_min: z.coerce.number().int().min(0).max(180).optional().default(0),
  count: z.coerce.number().int().min(3).max(60),
});

export async function createQuiz(_: AdminState, fd: FormData): Promise<AdminState> {
  const s = await requireRole(MANAGER_ROLES);
  const p = quizSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0].message };
  const topics = fd.getAll("topics").map(String) as QuizTopic[];
  const includeCustom = fd.get("include_custom") === "on";
  const id = await asUser(s, async (q) => {
    let pool = QUESTIONS.filter((x) => !topics.length || topics.includes(x.topic)).map((x) => x.id);
    if (includeCustom) {
      const custom = await q<{ id: string }>("select id from custom_questions");
      pool = [...pool, ...custom.map((c) => `c-${c.id}`)];
    }
    if (pool.length < 3) return null;
    const shuffled = pool.map((v) => ({ v, r: crypto.randomInt(1_000_000) })).sort((a, b) => a.r - b.r).map((x) => x.v);
    const picked = shuffled.slice(0, p.data.count);
    const [row] = await q<{ id: string }>(
      "insert into quizzes (org_id, title, description, question_ids, time_limit_sec, pass_score, created_by) values ($1,$2,$3,$4,$5,$6,$7) returning id",
      [s.orgId, p.data.title, p.data.description, JSON.stringify(picked), p.data.time_limit_min ? p.data.time_limit_min * 60 : null, p.data.pass_score, s.userId]);
    return row.id;
  });
  if (!id) return { error: "אין מספיק שאלות בנושאים שנבחרו" };
  await audit(s, "quiz.create", "quiz", { id });
  revalidatePath("/admin/content");
  return { ok: "המבחן נוצר ומופיע לכל העובדים במרכז המבחנים." };
}

export async function deleteQuiz(fd: FormData) {
  const s = await requireRole(MANAGER_ROLES);
  const id = uuid.parse(fd.get("id"));
  await asUser(s, (q) => q("delete from quizzes where id = $1 and org_id = $2", [id, s.orgId]));
  await audit(s, "quiz.delete", "quiz", { id });
  revalidatePath("/admin/content");
}

const questionSchema = z.object({
  topic: z.string().min(2).max(20),
  difficulty: z.coerce.number().int().min(1).max(5),
  type: z.enum(["mcq", "open"]),
  prompt: z.string().trim().min(5, "נא לכתוב את השאלה").max(500),
  explanation: z.string().trim().min(3, "נא לכתוב הסבר").max(800),
});

export async function createQuestion(_: AdminState, fd: FormData): Promise<AdminState> {
  const s = await requireRole(MANAGER_ROLES);
  const p = questionSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0].message };
  const d = p.data;
  let data: Record<string, unknown> = { ...d };
  if (d.type === "mcq") {
    const options = [0, 1, 2, 3].map((i) => String(fd.get(`option${i}`) ?? "").trim()).filter(Boolean);
    const correct = Number(fd.get("correct"));
    if (options.length < 2) return { error: "נדרשות לפחות שתי אפשרויות" };
    if (!(correct >= 0 && correct < options.length)) return { error: "בחרו את התשובה הנכונה" };
    data = { ...data, options, correctIndex: correct };
  } else {
    const points = String(fd.get("rubric") ?? "").split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 5);
    if (!points.length) return { error: "הוסיפו לפחות נקודת מפתח אחת לבדיקה" };
    data = { ...data, rubric: points.map((pt) => { const [point, kw] = pt.split("|"); return { point: point.trim(), keywords: (kw ?? point).split(",").map((k) => k.trim()).filter(Boolean) }; }) };
  }
  await asUser(s, (q) => q("insert into custom_questions (org_id, data, created_by) values ($1,$2,$3)", [s.orgId, JSON.stringify(data), s.userId]));
  await audit(s, "question.create", "custom_question");
  revalidatePath("/admin/content");
  return { ok: "השאלה נוספה לבנק השאלות של החברה" };
}

export async function deleteQuestion(fd: FormData) {
  const s = await requireRole(MANAGER_ROLES);
  const id = uuid.parse(fd.get("id"));
  await asUser(s, (q) => q("delete from custom_questions where id = $1", [id]));
  revalidatePath("/admin/content");
}

export async function createContent(_: AdminState, fd: FormData): Promise<AdminState> {
  const s = await requireRole(MANAGER_ROLES);
  const p = z.object({ title: z.string().trim().min(2, "נא לתת כותרת").max(120), body: z.string().trim().min(10, "התוכן קצר מדי").max(20000) }).safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0].message };
  await asUser(s, (q) => q("insert into training_content (org_id, title, body, created_by) values ($1,$2,$3,$4)", [s.orgId, p.data.title, p.data.body, s.userId]));
  await audit(s, "content.create", "training_content");
  revalidatePath("/admin/content");
  return { ok: "תוכן ההדרכה נשמר. אפשר להקצות אותו לעובדים." };
}

export async function deleteContent(fd: FormData) {
  const s = await requireRole(MANAGER_ROLES);
  const id = uuid.parse(fd.get("id"));
  await asUser(s, (q) => q("delete from training_content where id = $1", [id]));
  revalidatePath("/admin/content");
}

export async function updateCompany(_: AdminState, fd: FormData): Promise<AdminState> {
  const s = await requireRole(ADMIN_ONLY);
  const p = z.object({
    name: z.string().trim().min(2).max(80),
    industry: z.enum(["auto", "realestate", "insurance", "services", "b2b", "phone", "retail", "general"]),
    products: z.string().trim().max(2000),
    customer_types: z.string().trim().max(2000),
    sales_process: z.string().trim().max(2000),
  }).safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: "נא לבדוק את השדות" };
  const d = p.data;
  await asUser(s, (q) => q("update organizations set name=$2, industry=$3, products=$4, customer_types=$5, sales_process=$6 where id=$1",
    [s.orgId, d.name, d.industry, d.products, d.customer_types, d.sales_process]));
  await audit(s, "org.update", "organization");
  revalidatePath("/admin/settings");
  return { ok: "ההגדרות נשמרו. המוצר הראשון ישמש כברירת מחדל בסימולטור, וסוגי הלקוחות ותהליך המכירה מועברים ללקוח הווירטואלי כשה-AI מחובר." };
}

export async function createGoal(_: AdminState, fd: FormData): Promise<AdminState> {
  const s = await requireRole(MANAGER_ROLES);
  const p = z.object({
    title: z.string().trim().min(2).max(120),
    metric: z.enum(["avg_sim_score", "quiz_pass_rate", "sessions_per_week"]),
    target: z.coerce.number().int().min(1).max(1000),
    due_date: z.string().optional(),
  }).safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: "נא למלא את כל השדות" };
  const due = p.data.due_date && /^\d{4}-\d{2}-\d{2}$/.test(p.data.due_date) ? p.data.due_date : null;
  await asUser(s, (q) => q("insert into training_goals (org_id, title, metric, target, due_date, created_by) values ($1,$2,$3,$4,$5,$6)",
    [s.orgId, p.data.title, p.data.metric, p.data.target, due, s.userId]));
  revalidatePath("/admin/reports");
  return { ok: "היעד נוסף" };
}

export async function deleteGoal(fd: FormData) {
  const s = await requireRole(MANAGER_ROLES);
  const id = uuid.parse(fd.get("id"));
  await asUser(s, (q) => q("delete from training_goals where id = $1", [id]));
  revalidatePath("/admin/reports");
}

export async function purgeRecordings(fd: FormData) {
  const s = await requireRole(ADMIN_ONLY);
  const days = z.coerce.number().int().min(0).max(3650).parse(fd.get("days"));
  const n = await asUser(s, async (q) => (await q("delete from call_analyses where created_at < now() - ($1 || ' days')::interval returning id", [String(days)])).length);
  await audit(s, "call_analysis.purge", "call_analysis", { days, deleted: n });
  revalidatePath("/admin/settings");
  redirect(`/admin/settings?purged=${n}`);
}
