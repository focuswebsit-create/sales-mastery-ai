// Transparent heuristic scoring of a sales conversation.
// Every score includes a plain-language "why". Not a scientific measurement.

import { features, LEX } from "./analyze";
import type { SimState, Turn } from "./engine";

export type CategoryKey =
  | "opening" | "discovery" | "listening" | "trust" | "value" | "objections" | "negotiation" | "closing";

export const CATEGORY_LABEL: Record<CategoryKey, string> = {
  opening: "פתיחת השיחה",
  discovery: "בירור צרכים",
  listening: "הקשבה ללקוח",
  trust: "יצירת אמון",
  value: "הצגת ערך",
  objections: "טיפול בהתנגדויות",
  negotiation: "ניהול משא ומתן",
  closing: "ניסיון סגירה",
};

export interface Report {
  overall: number;
  outcome: "won" | "lost" | "open";
  categories: { key: CategoryKey; label: string; score: number; why: string }[];
  strengths: string[];
  weak: { text: string; issue: string; better: string }[];
  plan: string[];
  talkRatio: { rep: number; customer: number };
  objections: { text: string; handled: boolean }[];
  missedQuestions: string[];
  highlights: { text: string; note: string; speaker: "rep" | "customer" }[];
  trustCurve: number[];
  method: string;
  engine: string;
}

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

const OBJECTION_MARKERS = ["יקר", "לחשוב", "להתייעץ", "זול", "מתחר", "אחר כך", "שבוע הבא", "לא בטוח", "לא מעוניין", "וואטסאפ", "תשלח", "רק בודק", "לא סומך", "תקציב", "אין לי זמן"];

const DISCOVERY_CHECKS: { q: string; kw: string[] }[] = [
  { q: "מה המצב היום ומה גרם לך להתחיל לבדוק עכשיו?", kw: ["היום", "עכשיו", "גרם", "למה עכשיו", "המצב"] },
  { q: "מה הכי חשוב לך בהחלטה הזאת?", kw: ["חשוב", "עדיפות", "קריטי"] },
  { q: "מי עוד שותף להחלטה?", kw: ["מי עוד", "שותף", "להתייעץ", "מחליט"] },
  { q: "באיזה טווח תקציב נוח לך להיות?", kw: ["תקציב", "טווח", "חודשי", "כמה נוח"] },
  { q: "מתי היית רוצה שזה יקרה?", kw: ["מתי", "לוח זמנים", "עד מתי", "תאריך"] },
];

export function scoreConversation(turns: Turn[], state?: SimState | null, engine = "heuristic"): Report {
  const rep = turns.filter((t) => t.speaker === "rep");
  const cust = turns.filter((t) => t.speaker === "customer");
  const fs = rep.map((t) => features(t.text));
  const repWords = fs.reduce((a, f) => a + f.words, 0);
  const custWords = cust.reduce((a, t) => a + t.text.trim().split(/\s+/).length, 0);
  const total = Math.max(1, repWords + custWords);
  const repShare = repWords / total;
  const count = (k: keyof ReturnType<typeof features>) => fs.filter((f) => Boolean(f[k])).length;

  const openQs = count("openQ");
  const empathy = count("empathy");
  const transparency = count("transparency");
  const pressure = count("pressure");
  const monologues = count("monologue");
  const summarize = count("summarize");
  const closeTries = count("close");
  const firstValueIdx = fs.findIndex((f) => f.value);
  const firstOpenQIdx = fs.findIndex((f) => f.openQ);
  const firstDiscountIdx = fs.findIndex((f) => f.discount);

  const cats: Report["categories"] = [];

  // Opening
  {
    const o = fs.slice(0, 2);
    let sc = 25;
    const why: string[] = [];
    if (o.some((f) => f.rapport)) { sc += 25; why.push("פתיחה אישית ומנומסת"); } else why.push("לא הייתה הצגה עצמית או פתיחה אישית");
    if (o.some((f) => f.permission)) { sc += 15; why.push("ביקשת רשות להמשיך"); }
    if (o.some((f) => f.isQuestion)) { sc += 20; why.push("שאלת שאלה כבר בהתחלה"); } else why.push("לא שאלת שאלה בפתיחה");
    if (o[0] && o[0].words <= 40) sc += 15; else if (o[0]) why.push("משפט הפתיחה ארוך מדי");
    cats.push({ key: "opening", label: CATEGORY_LABEL.opening, score: clamp(rep.length ? sc : 0), why: why.join(". ") });
  }
  // Discovery
  {
    const table = [15, 45, 65, 80, 92];
    let sc = table[Math.min(openQs, 4)];
    const why = [`נשאלו ${openQs} שאלות פתוחות`];
    if (firstValueIdx !== -1 && (firstOpenQIdx === -1 || firstValueIdx < firstOpenQIdx)) { sc -= 15; why.push("הצגת פתרון לפני שבירר צרכים"); }
    cats.push({ key: "discovery", label: CATEGORY_LABEL.discovery, score: clamp(sc), why: why.join(". ") });
  }
  // Listening
  {
    let sc = repShare <= 0.5 ? 90 : repShare <= 0.6 ? 75 : repShare <= 0.7 ? 55 : 35;
    const why = [`דיברת ${Math.round(repShare * 100)}% מהזמן (לפי מספר מילים)`];
    if (summarize) { sc += 10; why.push("שיקפת ללקוח את דבריו"); }
    if (monologues) { sc -= 10 * monologues; why.push(`${monologues} מונולוגים ארוכים`); }
    if (pressure) { sc -= 15 * pressure; why.push("לחץ במקום הקשבה לצרכים"); }
    cats.push({ key: "listening", label: CATEGORY_LABEL.listening, score: clamp(sc), why: why.join(". ") });
  }
  // Trust
  {
    let sc = 35 + empathy * 12 + transparency * 10 - pressure * 20 - count("badmouth") * 15;
    if (state) sc = sc * 0.5 + state.trust * 0.5;
    const why = [`${empathy} ביטויי אמפתיה`, `${transparency} רגעי שקיפות`];
    if (pressure) why.push(`${pressure} משפטי לחץ`);
    if (state) why.push(`רמת האמון של הלקוח בסיום: ${state.trust}`);
    cats.push({ key: "trust", label: CATEGORY_LABEL.trust, score: clamp(sc), why: why.join(". ") });
  }
  // Value
  {
    const valueAfterNeeds = fs.filter((f, i) => f.value && firstOpenQIdx !== -1 && i > firstOpenQIdx).length;
    const anyValue = count("value");
    const sc = valueAfterNeeds >= 2 ? 88 : valueAfterNeeds === 1 ? 70 : anyValue ? 45 : 20;
    const why = anyValue ? `${anyValue} משפטי ערך, ${valueAfterNeeds} מהם אחרי בירור צרכים` : "לא הוצג ערך מוחשי ללקוח";
    cats.push({ key: "value", label: CATEGORY_LABEL.value, score: clamp(sc), why });
  }
  // Objections
  let objList: Report["objections"] = [];
  {
    let sc: number;
    let why: string;
    if (state && state.raised.length) {
      const h = state.raised.filter((r) => r.handled).length;
      sc = 30 + (h / state.raised.length) * 65;
      why = `טופלו ${h} מתוך ${state.raised.length} התנגדויות`;
      objList = state.raised.map((r) => ({ text: r.text, handled: r.handled }));
    } else {
      // transcript mode: detect customer objections and check the next rep turn
      let raised = 0, handled = 0;
      turns.forEach((t, i) => {
        if (t.speaker !== "customer" || !OBJECTION_MARKERS.some((m) => t.text.includes(m))) return;
        raised++;
        const next = turns.slice(i + 1).find((x) => x.speaker === "rep");
        const ok = next ? (() => { const f = features(next.text); return (f.empathy || f.isQuestion) && !f.pressure; })() : false;
        if (ok) handled++;
        objList.push({ text: t.text, handled: ok });
      });
      sc = raised ? 30 + (handled / raised) * 65 : 60;
      why = raised ? `זוהו ${raised} התנגדויות, ${handled} קיבלו מענה מכבד עם בירור` : "לא זוהו התנגדויות מפורשות";
    }
    cats.push({ key: "objections", label: CATEGORY_LABEL.objections, score: clamp(sc), why });
  }
  // Negotiation
  {
    const priceTalk = turns.some((t) => /מחיר|יקר|הנחה|עולה|תקציב|זול/.test(t.text));
    let sc = 70;
    let why = "לא התקיים משא ומתן על מחיר בשיחה";
    if (priceTalk) {
      sc = 80;
      why = "כשעלה נושא המחיר, נשארת על הערך";
      if (firstDiscountIdx !== -1 && (firstValueIdx === -1 || firstDiscountIdx <= firstValueIdx)) { sc = 35; why = "הצעת הנחה לפני שבנית ערך"; }
      else if (firstDiscountIdx !== -1) { sc = 60; why = "הצעת הנחה. עדיף לקבל משהו בתמורה (התחייבות, מועד)"; }
    }
    cats.push({ key: "negotiation", label: CATEGORY_LABEL.negotiation, score: clamp(sc), why });
  }
  // Closing
  {
    let sc = closeTries === 0 ? 15 : 55 + Math.min(closeTries, 3) * 8;
    const why = [closeTries ? `${closeTries} ניסיונות להתקדם לצעד הבא` : "לא הוצע צעד הבא ברור"];
    if (count("nextStep")) { sc += 8; why.push("הוגדר צעד הבא עם זמן"); }
    if (state?.outcome === "won") { sc += 12; why.push("הלקוח הסכים להתקדם"); }
    if (pressure && closeTries) { sc -= 15; why.push("הסגירה לוותה בלחץ"); }
    cats.push({ key: "closing", label: CATEGORY_LABEL.closing, score: clamp(sc), why: why.join(". ") });
  }

  const weights: Record<CategoryKey, number> = { opening: 0.8, discovery: 1.4, listening: 1.1, trust: 1.2, value: 1.1, objections: 1.3, negotiation: 0.8, closing: 1.3 };
  const wsum = Object.values(weights).reduce((a, b) => a + b, 0);
  let overall = cats.reduce((a, c) => a + c.score * weights[c.key], 0) / wsum;
  if (rep.length < 3) overall *= 0.6;

  // Weak sentences with better alternatives
  const weak: Report["weak"] = [];
  rep.forEach((t, i) => {
    const f = fs[i];
    if (f.pressure) weak.push({ text: t.text, issue: "לחץ או דחיפות מלאכותית פוגעים באמון", better: "אני רוצה שתרגיש בנוח עם ההחלטה. מה עוד צריך לקרות כדי שתרגיש שזה נכון לך?" });
    else if (f.badmouth) weak.push({ text: t.text, issue: "השמצת מתחרים נשמעת לא מקצועית", better: "אני מכבד את ההצעה שקיבלת. בוא נשים את שתי ההצעות זו מול זו ונבדוק מה כלול בכל אחת." });
    else if (f.discount && (firstValueIdx === -1 || i <= firstValueIdx)) weak.push({ text: t.text, issue: "הנחה מוקדמת מלמדת את הלקוח שהמחיר גמיש ומורידה ערך", better: "לפני שנדבר על מספרים, מה הכי חשוב לך לקבל בעסקה הזאת?" });
    else if (f.monologue) weak.push({ text: t.text, issue: "משפט ארוך מדי. הלקוח מפסיק להקשיב", better: "בקצרה: " + t.text.split(/[.!?]/)[0].trim() + ". מה מזה הכי רלוונטי בשבילך?" });
    else if (f.closedQ && !f.openQ && i < 4) weak.push({ text: t.text, issue: "שאלה סגורה בשלב הבירור מקבלת כן/לא ולא מידע", better: "ספר לי, מה הכי חשוב לך בהחלטה הזאת?" });
    else if (f.value && firstOpenQIdx !== -1 && i < firstOpenQIdx) weak.push({ text: t.text, issue: "הצגת יתרונות לפני שהבנת צרכים", better: "לפני שאספר לך על האפשרויות, מה גרם לך להתחיל לבדוק דווקא עכשיו?" });
  });

  const sorted = [...cats].sort((a, b) => a.score - b.score);
  const TIPS: Record<CategoryKey, string> = {
    opening: "פתח בהצגה קצרה, סיבת הפנייה, ובקשת רשות: ״זה זמן טוב לשתי דקות?״",
    discovery: "שאל לפחות שלוש שאלות פתוחות לפני שאתה מציג פתרון: מצב קיים, מה חשוב, מי מחליט.",
    listening: "שאף לדבר פחות מ-50% מהזמן. שקף ללקוח: ״אם הבנתי נכון…״",
    trust: "הכר ברגשות של הלקוח והיה שקוף לגבי מגבלות. ותר על משפטי דחיפות.",
    value: "חבר כל יתרון לצורך שהלקוח אמר: ״אמרת שחשוב לך X, לכן…״",
    objections: "בכל התנגדות: הכר, שאל שאלה מבררת, ורק אז ענה.",
    negotiation: "אל תיתן הנחה לפני ערך. אם נותנים, קבל משהו בתמורה.",
    closing: "סיים כל שיחה עם הצעה לצעד הבא ברור, עם תאריך ושעה.",
  };
  const plan = sorted.slice(0, 3).map((c) => `${c.label}: ${TIPS[c.key]}`);
  const strengths = [...cats].sort((a, b) => b.score - a.score).slice(0, 2).filter((c) => c.score >= 60).map((c) => `${c.label}: ${c.why}`);

  const allRepText = rep.map((t) => t.text).join(" ");
  const missedQuestions = DISCOVERY_CHECKS.filter((d) => !d.kw.some((k) => allRepText.includes(k))).map((d) => d.q);

  const highlights: Report["highlights"] = [];
  turns.forEach((t, i) => {
    if (t.speaker === "customer" && objList.some((o) => o.text === t.text)) highlights.push({ text: t.text, note: "התנגדות", speaker: "customer" });
    if (t.speaker === "rep") {
      const f = features(t.text);
      if (f.openQ && f.empathy) highlights.push({ text: t.text, note: "אמפתיה ושאלה פתוחה", speaker: "rep" });
      if (f.pressure) highlights.push({ text: t.text, note: "רגע של לחץ", speaker: "rep" });
    }
    void i;
  });

  return {
    overall: clamp(overall),
    outcome: state?.outcome ?? "open",
    categories: cats,
    strengths,
    weak: weak.slice(0, 6),
    plan,
    talkRatio: { rep: Math.round(repShare * 100), customer: 100 - Math.round(repShare * 100) },
    objections: objList,
    missedQuestions,
    highlights: highlights.slice(0, 8),
    trustCurve: state?.trustHistory ?? [],
    method:
      "הציון מחושב לפי כללים שקופים: ספירת שאלות פתוחות, יחס דיבור לפי מילים, ביטויי אמפתיה ושקיפות, טיפול בהתנגדויות וניסיונות סגירה. זו הערכה מנחה לאימון, לא מדידה מדעית.",
    engine,
  };
}

export { LEX };
