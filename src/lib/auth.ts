import "server-only";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import { sys, tenant, type Query, type TenantCtx } from "./db";

export type Role = "super_admin" | "company_admin" | "sales_manager" | "sales_rep";

export interface Session {
  userId: string;
  orgId: string | null;
  role: Role;
  name: string;
  email: string;
}

const COOKIE = "smai_session";

function secret(): Uint8Array {
  let s = process.env.SESSION_SECRET;
  if (!s) {
    if (process.env.NODE_ENV === "production" && process.env.DATABASE_URL) {
      throw new Error("SESSION_SECRET must be set in production");
    }
    const f = path.join(process.cwd(), ".data", "session-secret");
    fs.mkdirSync(path.dirname(f), { recursive: true });
    if (!fs.existsSync(f)) fs.writeFileSync(f, crypto.randomBytes(48).toString("hex"));
    s = fs.readFileSync(f, "utf8");
  }
  return new TextEncoder().encode(s);
}

export async function createSession(userId: string) {
  const token = await new SignJWT({ sub: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(secret());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function destroySession() {
  (await cookies()).delete(COOKIE);
}

export async function getSession(): Promise<Session | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    const rows = await sys<{ id: string; org_id: string | null; role: Role; name: string; email: string; is_active: boolean }>(
      "select id, org_id, role, name, email, is_active from users where id = $1",
      [payload.sub],
    );
    const u = rows[0];
    if (!u || !u.is_active) return null;
    return { userId: u.id, orgId: u.org_id, role: u.role, name: u.name, email: u.email };
  } catch {
    return null;
  }
}

export async function requireUser(): Promise<Session> {
  const s = await getSession();
  if (!s) redirect("/login");
  if (s.role === "super_admin" && !s.orgId) redirect("/super");
  return s;
}

export const MANAGER_ROLES: Role[] = ["company_admin", "sales_manager", "super_admin"];

export async function requireRole(roles: Role[]): Promise<Session> {
  const s = await getSession();
  if (!s) redirect("/login");
  if (!roles.includes(s.role)) redirect("/dashboard");
  return s;
}

export function ctxOf(s: Session): TenantCtx {
  return { orgId: s.orgId, userId: s.userId, isSuper: s.role === "super_admin" };
}

/** Run tenant-scoped queries for the current session. */
export function asUser<T>(s: Session, fn: (q: Query) => Promise<T>) {
  return tenant(ctxOf(s), fn);
}

export function isManager(role: Role) {
  return role === "company_admin" || role === "sales_manager" || role === "super_admin";
}

export const ROLE_LABEL: Record<Role, string> = {
  super_admin: "מנהל מערכת",
  company_admin: "מנהל חברה",
  sales_manager: "מנהל מכירות",
  sales_rep: "איש מכירות",
};

export async function audit(s: Session, action: string, entity?: string, meta: Record<string, unknown> = {}) {
  await asUser(s, (q) =>
    q("insert into audit_log (org_id, user_id, action, entity, meta) values ($1,$2,$3,$4,$5)", [
      s.orgId, s.userId, action, entity ?? null, JSON.stringify(meta),
    ]),
  );
}

// Shared rate limiting backed by the database (works across serverless instances).
// Per-account: 10 failures / 15 min. Per-IP: 40 failures / 15 min, only when the IP comes from a trusted proxy.
export async function clientIp(h: Headers): Promise<string | null> {
  if (process.env.VERCEL) return h.get("x-real-ip") || h.get("x-forwarded-for")?.split(",")[0]?.trim() || null;
  if (process.env.TRUST_PROXY === "1") return h.get("x-forwarded-for")?.split(",")[0]?.trim() || null;
  return null; // no trusted proxy: ignore client-supplied headers
}

export async function attemptsAllowed(keys: { key: string; max: number }[]) {
  for (const k of keys) {
    const [r] = await sys<{ n: number }>(
      "select count(*)::int as n from auth_attempts where key = $1 and not ok and created_at > now() - interval '15 minutes'", [k.key]);
    if (r.n >= k.max) return false;
  }
  return true;
}

export async function recordAttempt(keys: string[], ok: boolean) {
  for (const k of keys) await sys("insert into auth_attempts (key, ok) values ($1,$2)", [k, ok]);
  if (ok) await sys("delete from auth_attempts where key = any($1::text[]) and not ok", [keys.filter((k) => k.startsWith("acct:"))]);
  if (Math.random() < 0.02) await sys("delete from auth_attempts where created_at < now() - interval '1 day'");
}
