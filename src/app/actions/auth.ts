"use server";
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { z } from "zod";
import { sys } from "@/lib/db";
import { createSession, destroySession, loginAllowed, loginFailed, loginSucceeded } from "@/lib/auth";

export type FormState = { error?: string; ok?: string } | undefined;

const emailSchema = z.string().trim().toLowerCase().email("כתובת אימייל לא תקינה");
const passSchema = z.string().min(8, "הסיסמה צריכה לכלול לפחות 8 תווים");

export async function login(_: FormState, fd: FormData): Promise<FormState> {
  const email = emailSchema.safeParse(fd.get("email"));
  const password = String(fd.get("password") ?? "");
  if (!email.success) return { error: "כתובת אימייל לא תקינה" };
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0] ?? "local";
  const key = `${ip}:${email.data}`;
  if (!loginAllowed(key)) return { error: "יותר מדי ניסיונות. נסו שוב בעוד 15 דקות." };
  const rows = await sys<{ id: string; password_hash: string; is_active: boolean; role: string; org_id: string | null }>(
    "select id, password_hash, is_active, role, org_id from users where email = $1", [email.data],
  );
  const u = rows[0];
  if (!u || !u.is_active || !bcrypt.compareSync(password, u.password_hash)) {
    loginFailed(key);
    return { error: "האימייל או הסיסמה שגויים" };
  }
  loginSucceeded(key);
  await createSession(u.id);
  await sys("insert into audit_log (org_id, user_id, action) values ($1,$2,'login')", [u.org_id, u.id]);
  redirect(u.role === "super_admin" && !u.org_id ? "/super" : "/dashboard");
}

const registerSchema = z.object({
  company: z.string().trim().min(2, "שם החברה קצר מדי").max(80),
  industry: z.enum(["auto", "realestate", "insurance", "services", "b2b", "phone", "retail", "general"]),
  name: z.string().trim().min(2, "נא להזין שם מלא").max(60),
  email: emailSchema,
  password: passSchema,
});

export async function register(_: FormState, fd: FormData): Promise<FormState> {
  const parsed = registerSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  const exists = await sys("select 1 from users where email = $1", [d.email]);
  if (exists.length) return { error: "כבר קיים משתמש עם האימייל הזה" };
  const [org] = await sys<{ id: string }>("insert into organizations (name, industry) values ($1,$2) returning id", [d.company, d.industry]);
  const [u] = await sys<{ id: string }>(
    "insert into users (org_id, email, name, password_hash, role) values ($1,$2,$3,$4,'company_admin') returning id",
    [org.id, d.email, d.name, bcrypt.hashSync(d.password, 10)],
  );
  await sys("insert into audit_log (org_id, user_id, action, entity) values ($1,$2,'org.create','organization')", [org.id, u.id]);
  await createSession(u.id);
  redirect("/admin/settings?welcome=1");
}

export async function acceptInvite(_: FormState, fd: FormData): Promise<FormState> {
  const token = String(fd.get("token") ?? "");
  const name = z.string().trim().min(2).max(60).safeParse(fd.get("name"));
  const password = passSchema.safeParse(fd.get("password"));
  if (!name.success) return { error: "נא להזין שם מלא" };
  if (!password.success) return { error: password.error.issues[0].message };
  const inv = (await sys<{ id: string; org_id: string; email: string; role: string; team_id: string | null }>(
    "select id, org_id, email, role, team_id from invitations where token = $1 and accepted_at is null and expires_at > now()", [token],
  ))[0];
  if (!inv) return { error: "ההזמנה לא בתוקף או שכבר נוצלה" };
  const exists = await sys("select 1 from users where email = $1", [inv.email]);
  if (exists.length) return { error: "כבר קיים משתמש עם האימייל הזה. התחברו עם הסיסמה הקיימת." };
  const [u] = await sys<{ id: string }>(
    "insert into users (org_id, team_id, email, name, password_hash, role) values ($1,$2,$3,$4,$5,$6) returning id",
    [inv.org_id, inv.team_id, inv.email, name.data, bcrypt.hashSync(password.data, 10), inv.role],
  );
  await sys("update invitations set accepted_at = now() where id = $1", [inv.id]);
  await sys("insert into audit_log (org_id, user_id, action, entity) values ($1,$2,'invite.accept','user')", [inv.org_id, u.id]);
  await createSession(u.id);
  redirect("/dashboard");
}

export async function logout() {
  await destroySession();
  redirect("/login");
}
