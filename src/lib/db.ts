import "server-only";
import fs from "node:fs";
import path from "node:path";

/**
 * Database access layer.
 *  - DATABASE_URL set  → real Postgres (e.g. Supabase) through the `postgres` driver.
 *  - otherwise         → embedded Postgres (PGlite) persisted in ./.data/pg — local/dev only.
 * Both run the same schema and the same Row Level Security policies.
 */

export type Row = Record<string, unknown>;
export type Query = <T = Row>(text: string, params?: unknown[]) => Promise<T[]>;

export interface TenantCtx {
  orgId: string | null;
  userId: string;
  isSuper: boolean;
}

interface Driver {
  query: Query;
  transaction<T>(fn: (q: Query) => Promise<T>): Promise<T>;
  kind: "pglite" | "postgres";
}

const g = globalThis as unknown as { __smaiDriver?: Promise<Driver> };

async function createDriver(): Promise<Driver> {
  const url = process.env.DATABASE_URL;
  if (url) {
    const postgres = (await import("postgres")).default;
    // The app passes JSON columns as already-serialized strings (PGlite-compatible).
    // postgres.js would JSON.stringify them again for json/jsonb params, storing a JSON *string* scalar.
    const passJson = (x: unknown) => (typeof x === "string" ? x : JSON.stringify(x));
    const sql = postgres(url, {
      max: Number(process.env.DB_POOL_MAX || 3), prepare: false, idle_timeout: 20, connect_timeout: 15,
      types: {
        json: { to: 114, from: [114], serialize: passJson, parse: (x: string) => JSON.parse(x) },
        jsonb: { to: 3802, from: [3802], serialize: passJson, parse: (x: string) => JSON.parse(x) },
      },
    });
    type Unsafe = { unsafe: (t: string, p?: never[]) => Promise<unknown> };
    const wrap = (s: Unsafe): Query =>
      (async (text: string, params: unknown[] = []) => (await s.unsafe(text, params as never[])) as unknown) as Query;
    return {
      kind: "postgres",
      query: wrap(sql as unknown as Unsafe),
      transaction: (fn) => sql.begin((tx) => fn(wrap(tx as unknown as Unsafe))) as never,
    };
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const dir = path.join(process.cwd(), ".data", "pg");
  fs.mkdirSync(dir, { recursive: true });
  const db = new PGlite(dir);
  await db.waitReady;
  const wrap = (s: { query: typeof db.query }): Query =>
    (async (text: string, params: unknown[] = []) => (await s.query(text, params)).rows) as Query;
  return {
    kind: "pglite",
    query: wrap(db),
    transaction: (fn) => db.transaction((tx) => fn(wrap(tx as never))),
  };
}

async function init(): Promise<Driver> {
  const d = await createDriver();
  if (d.kind === "pglite" || process.env.AUTO_MIGRATE === "1") {
    const schema = fs.readFileSync(path.join(process.cwd(), "db", "schema.sql"), "utf8");
    await d.transaction(async (q) => {
      for (const stmt of splitSql(schema)) await q(stmt);
    });
    const { ensureSeed } = await import("./seed");
    await ensureSeed(d.query);
  } else if (process.env.SEED_ON_START === "1") {
    const { ensureSeed } = await import("./seed");
    await ensureSeed(d.query);
  }
  return d;
}

/** Split SQL on semicolons that are not inside $$ blocks or quotes. */
function splitSql(src: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inDollar = false;
  let inQuote = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (!inQuote && src.startsWith("$$", i)) {
      inDollar = !inDollar;
      cur += "$$";
      i++;
      continue;
    }
    if (!inDollar && ch === "'") inQuote = !inQuote;
    if (!inDollar && !inQuote && ch === "-" && src[i + 1] === "-") {
      const nl = src.indexOf("\n", i);
      i = nl === -1 ? src.length : nl;
      cur += "\n";
      continue;
    }
    if (ch === ";" && !inDollar && !inQuote) {
      if (cur.trim()) out.push(cur.trim());
      cur = "";
    } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

function driver(): Promise<Driver> {
  if (!g.__smaiDriver) g.__smaiDriver = init().catch((e) => { g.__smaiDriver = undefined; throw e; });
  return g.__smaiDriver;
}

/** Privileged access (bypasses RLS). Only for auth, invitations, seeding and super-admin tooling. */
export async function sys<T = Row>(text: string, params: unknown[] = []): Promise<T[]> {
  return (await driver()).query<T>(text, params);
}

/** Run queries as the tenant: RLS enforced via the smai_rls role and per-transaction settings. */
export async function tenant<T>(ctx: TenantCtx, fn: (q: Query) => Promise<T>): Promise<T> {
  const d = await driver();
  return d.transaction(async (q) => {
    await q(
      "select set_config('app.org_id', $1, true), set_config('app.user_id', $2, true), set_config('app.is_super', $3, true)",
      [ctx.orgId ?? "", ctx.userId, ctx.isSuper ? "true" : "false"],
    );
    await q("set local role smai_rls");
    return fn(q);
  });
}

export async function dbKind() {
  return (await driver()).kind;
}
