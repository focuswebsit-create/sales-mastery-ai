import { NextResponse } from "next/server";
import { sys, dbKind } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Liveness + database connectivity. Exposes no data beyond counts of seeded content. */
export async function GET() {
  try {
    const [r] = await sys<{ orgs: number; quizzes: number }>(
      "select (select count(*)::int from organizations) as orgs, (select count(*)::int from quizzes where org_id is null) as quizzes");
    return NextResponse.json({ ok: true, db: await dbKind(), orgs: r.orgs, quizzes: r.quizzes });
  } catch (e) {
    console.error("health", e);
    return NextResponse.json({ ok: false, error: (e as Error).message.slice(0, 160) }, { status: 503 });
  }
}
