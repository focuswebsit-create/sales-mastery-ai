import "server-only";
import bcrypt from "bcryptjs";
import type { Query } from "./db";
import { QUESTIONS, TOPIC_LABEL } from "@/content";
import type { QuizTopic } from "@/content/types";
import { scoreConversation } from "./sim/scoring";
import type { Turn } from "./sim/engine";

export const DEMO_PASSWORD = "Demo1234!";

export async function ensureSeed(q: Query) {
  const existing = await q<{ n: number }>("select count(*)::int as n from quizzes where org_id is null");
  if (existing[0].n === 0) await seedQuizzes(q);
  const orgs = await q<{ n: number }>("select count(*)::int as n from organizations");
  if (orgs[0].n === 0 && process.env.SEED_DEMO !== "0") await seedDemo(q);
}

async function seedQuizzes(q: Query) {
  const topics = Object.keys(TOPIC_LABEL) as QuizTopic[];
  for (const t of topics) {
    const ids = QUESTIONS.filter((x) => x.topic === t).map((x) => x.id);
    if (!ids.length) continue;
    await q("insert into quizzes (org_id, title, description, question_ids, time_limit_sec, pass_score) values (null,$1,$2,$3,null,70)", [
      `${TOPIC_LABEL[t]}`, `כל השאלות בנושא ${TOPIC_LABEL[t]} (${ids.length})`, JSON.stringify(ids),
    ]);
  }
  const mixed = spread(QUESTIONS.filter((x) => x.type !== "open").map((x) => x.id), 20);
  await q("insert into quizzes (org_id, title, description, question_ids, time_limit_sec, pass_score) values (null,$1,$2,$3,$4,75)", [
    "מבחן מסכם בזמן", "20 שאלות מכל הנושאים, 15 דקות", JSON.stringify(mixed), 15 * 60,
  ]);
  const scenario = QUESTIONS.filter((x) => x.type === "scenario" || x.type === "error_spotting").map((x) => x.id);
  await q("insert into quizzes (org_id, title, description, question_ids, time_limit_sec, pass_score) values (null,$1,$2,$3,$4,70)", [
    "תרחישים וזיהוי טעויות", "שאלות מבוססות מקרים אמיתיים מהשטח", JSON.stringify(spread(scenario, 15)), 12 * 60,
  ]);
  const scripts = QUESTIONS.filter((x) => x.type === "script_completion").map((x) => x.id);
  await q("insert into quizzes (org_id, title, description, question_ids, time_limit_sec, pass_score) values (null,$1,$2,$3,null,70)", [
    "השלמת תסריטי שיחה", "בחר את המשפט שהכי מתאים לרגע בשיחה", JSON.stringify(scripts),
  ]);
}

function spread<T>(arr: T[], n: number): T[] {
  if (arr.length <= n) return arr;
  const step = arr.length / n;
  return Array.from({ length: n }, (_, i) => arr[Math.floor(i * step)]);
}

const SAMPLE_GOOD: Turn[] = [
  { speaker: "customer", text: "היי, השארתי פרטים על הקרוסאובר.", at: "" },
  { speaker: "rep", text: "היי, נעים מאוד, מדבר יואב מהסוכנות. זה זמן טוב לשתי דקות?", at: "" },
  { speaker: "customer", text: "כן, בטח.", at: "" },
  { speaker: "rep", text: "מה גרם לך להתחיל לבדוק רכב דווקא עכשיו?", at: "" },
  { speaker: "customer", text: "הרכב שלי ישן ויש לי שני ילדים, חשוב לי בטיחות.", at: "" },
  { speaker: "rep", text: "מבין לגמרי. מה עוד חשוב לך חוץ מבטיחות?", at: "" },
  { speaker: "customer", text: "שזה לא יהיה יקר מדי.", at: "" },
  { speaker: "rep", text: "הגיוני. אז מה שזה נותן לך בפועל: מערכות בטיחות מלאות והחזר חודשי שמתאים לך. מה דעתך שנקבע נסיעת מבחן ביום חמישי?", at: "" },
  { speaker: "customer", text: "אוקיי, בוא נקבע.", at: "" },
];
const SAMPLE_WEAK: Turn[] = [
  { speaker: "customer", text: "היי, אני רוצה לדעת מחיר.", at: "" },
  { speaker: "rep", text: "יש לנו מבצע רק היום, אני אתן לך הנחה מיוחדת אם תחליט עכשיו.", at: "" },
  { speaker: "customer", text: "רגע, זה יקר לי.", at: "" },
  { speaker: "rep", text: "אין מה לחשוב, לא תמצא מחיר כזה בשום מקום, המתחרים עובדים עליך.", at: "" },
  { speaker: "customer", text: "אני צריך לחשוב.", at: "" },
];

async function seedDemo(q: Query) {
  const hash = bcrypt.hashSync(DEMO_PASSWORD, 10);
  const superPass = process.env.SUPER_ADMIN_PASSWORD || "Super1234!";
  await q("insert into users (org_id, email, name, password_hash, role, is_demo) values (null,$1,$2,$3,'super_admin',true)", [
    "super@salesmastery.demo", "מנהל מערכת", bcrypt.hashSync(superPass, 10),
  ]);

  const [org] = await q<{ id: string }>(
    `insert into organizations (name, industry, products, customer_types, sales_process, is_demo)
     values ($1,'auto',$2,$3,$4,true) returning id`,
    [
      "סוכנות הדגמה — רכב",
      "רכבי קרוסאובר ומשפחתיים חדשים, רכבים חשמליים, טרייד אין, מימון בשיתוף גוף מימון",
      "משפחות צעירות, לקוחות שמחליפים רכב ישן, לקוחות פרטיים שמגיעים מליד באתר",
      "ליד נכנס ← שיחה ראשונה ← תיאום נסיעת מבחן ← פגישה באולם ← הצעת מחיר ← סגירה ← מסירה",
    ],
  );
  const [teamA] = await q<{ id: string }>("insert into teams (org_id, name) values ($1,'צוות אולם תצוגה') returning id", [org.id]);
  const [teamB] = await q<{ id: string }>("insert into teams (org_id, name) values ($1,'מוקד טלפוני') returning id", [org.id]);

  const people = [
    { email: "admin@demo.co.il", name: "מיכל אדמין", role: "company_admin", team: null },
    { email: "manager@demo.co.il", name: "רועי מנהל", role: "sales_manager", team: teamA.id },
    { email: "rep1@demo.co.il", name: "יואב כהן", role: "sales_rep", team: teamA.id },
    { email: "rep2@demo.co.il", name: "שירן לוי", role: "sales_rep", team: teamA.id },
    { email: "rep3@demo.co.il", name: "עידו מזרחי", role: "sales_rep", team: teamB.id },
    { email: "rep4@demo.co.il", name: "ליאת פרץ", role: "sales_rep", team: teamB.id },
  ];
  const ids: Record<string, string> = {};
  for (const p of people) {
    const [u] = await q<{ id: string }>(
      "insert into users (org_id, team_id, email, name, password_hash, role, is_demo) values ($1,$2,$3,$4,$5,$6,true) returning id",
      [org.id, p.team, p.email, p.name, hash, p.role],
    );
    ids[p.email] = u.id;
  }

  // Sample (clearly demo) activity so manager reports are not empty
  const plan: [string, Turn[], string, number][] = [
    ["rep1@demo.co.il", SAMPLE_GOOD, "ready", 2], ["rep1@demo.co.il", SAMPLE_GOOD, "comparer", 3],
    ["rep2@demo.co.il", SAMPLE_GOOD, "hesitant", 2], ["rep2@demo.co.il", SAMPLE_WEAK, "price_only", 2],
    ["rep3@demo.co.il", SAMPLE_WEAK, "rushed", 3], ["rep3@demo.co.il", SAMPLE_WEAK, "skeptic", 3],
    ["rep4@demo.co.il", SAMPLE_GOOD, "budget", 1],
  ];
  let day = 6;
  for (const [email, turns, persona, diff] of plan) {
    const report = scoreConversation(turns, null, "demo-seed");
    await q(
      `insert into simulations (org_id, user_id, persona, difficulty, industry, product, status, transcript, state, score, report, engine, created_at, ended_at)
       values ($1,$2,$3,$4,'auto','רכב קרוסאובר','completed',$5,'{}',$6,$7,'demo-seed', now() - ($8 || ' days')::interval, now() - ($8 || ' days')::interval)`,
      [org.id, ids[email], persona, diff, JSON.stringify(turns), report.overall, JSON.stringify(report), String(day)],
    );
    await q("insert into xp_events (org_id, user_id, amount, reason, created_at) values ($1,$2,$3,'נתוני הדגמה', now() - ($4 || ' days')::interval)", [
      org.id, ids[email], 10 + Math.round(report.overall / 2), String(day),
    ]);
    await q("update users set xp = xp + $2 where id = $1", [ids[email], 10 + Math.round(report.overall / 2)]);
    day = Math.max(0, day - 1);
  }
  await q(
    "insert into training_goals (org_id, title, metric, target, due_date, created_by) values ($1,'ממוצע סימולציות 75 עד סוף החודש','avg_sim_score',75, date_trunc('month', now()) + interval '1 month' - interval '1 day', $2)",
    [org.id, ids["admin@demo.co.il"]],
  );
  await q(
    "insert into training_content (org_id, title, body, created_by) values ($1,$2,$3,$4)",
    [org.id, "נוהל טרייד אין בסוכנות (דוגמה)", "1. לפני שמדברים על מחיר הרכב הישן, שואלים על מצבו, היסטוריית טיפולים וק״מ.\n2. מסבירים בשקיפות איך נקבעת ההערכה (מחירון, מצב, ביקוש).\n3. לא מתחייבים למספר לפני בדיקה פיזית.\n4. מציגים את המחיר הסופי כולל טרייד אין בכתב.", ids["admin@demo.co.il"]],
  );

  // A second tenant, to demonstrate data isolation
  const [org2] = await q<{ id: string }>(
    "insert into organizations (name, industry, products, is_demo) values ('משרד נדל״ן הדגמה','realestate','דירות יד שנייה ופרויקטים חדשים',true) returning id",
  );
  await q("insert into users (org_id, email, name, password_hash, role, is_demo) values ($1,'admin@realestate-demo.co.il','אורי נדל״ן',$2,'company_admin',true)", [org2.id, hash]);
}
