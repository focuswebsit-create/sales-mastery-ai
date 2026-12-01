import { NextResponse } from "next/server";
import { getSession, asUser, isManager, audit } from "@/lib/auth";

export const runtime = "nodejs";

function csvCell(v: unknown) {
  let s = v === null || v === undefined ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // prevent CSV formula injection
  return `"${s.replace(/"/g, '""')}"`;
}

export async function GET(req: Request) {
  const s = await getSession();
  if (!s || !s.orgId || !isManager(s.role)) return NextResponse.json({ error: "אין הרשאה" }, { status: 403 });
  const days = [7, 30, 90].includes(Number(new URL(req.url).searchParams.get("days"))) ? Number(new URL(req.url).searchParams.get("days")) : 30;
  const rows = await asUser(s, (q) => q<Record<string, unknown>>(
    `select u.name as "שם", u.email as "אימייל", coalesce(t.name,'') as "צוות", u.role as "תפקיד", u.xp as "XP",
      (select count(*) from simulations s where s.user_id = u.id and s.status='completed' and s.created_at > now() - ($1 || ' days')::interval) as "סימולציות",
      (select round(avg(score)) from simulations s where s.user_id = u.id and s.status='completed' and s.created_at > now() - ($1 || ' days')::interval) as "ממוצע סימולציות",
      (select count(*) from quiz_attempts a where a.user_id = u.id and a.passed and a.finished_at > now() - ($1 || ' days')::interval) as "מבחנים שעבר",
      (select round(avg(score)) from objection_attempts a where a.user_id = u.id and a.created_at > now() - ($1 || ' days')::interval) as "ממוצע התנגדויות",
      (select count(*) from assignments a where a.user_id = u.id and a.status='open') as "משימות פתוחות"
     from users u left join teams t on t.id = u.team_id where u.is_active order by u.name`, [String(days)]));
  const headers = rows[0] ? Object.keys(rows[0]) : ["שם"];
  const csv = "﻿" + [headers.map(csvCell).join(","), ...rows.map((r) => headers.map((h) => csvCell(r[h])).join(","))].join("\r\n");
  await audit(s, "report.export", "report", { days, rows: rows.length });
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="team-report-${days}d.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
