import { objectionsA } from "./objections-a";
import { objectionsB } from "./objections-b";
import { quizA } from "./quiz-a";
import { quizB } from "./quiz-b";
import { scripts } from "./scripts";
import type { Objection, QuizQuestion, CallScript, ObjectionCategory, QuizTopic, ScriptType } from "./types";

export const OBJECTIONS: Objection[] = [...objectionsA, ...objectionsB];
export const QUESTIONS: QuizQuestion[] = [...quizA, ...quizB];
export const SCRIPTS: CallScript[] = scripts;

export const objectionById = (id: string) => OBJECTIONS.find((o) => o.id === id);
export const questionById = (id: string) => QUESTIONS.find((q) => q.id === id);
export const scriptById = (id: string) => SCRIPTS.find((s) => s.id === id);

export const OBJ_CATEGORY_LABEL: Record<ObjectionCategory, string> = {
  price: "מחיר", stall: "דחייה והתלבטות", trust: "אמון", authority: "סמכות החלטה", communication: "תקשורת",
  competition: "מתחרים", need: "צורך", timing: "תזמון", financing: "מימון", product: "מוצר",
};

export const TOPIC_LABEL: Record<QuizTopic, string> = {
  opening: "פתיחת שיחה", discovery: "בירור צרכים", listening: "הקשבה", trust: "אמון", value: "הצגת ערך",
  objections: "התנגדויות", negotiation: "משא ומתן", closing: "סגירה", followup: "פולואפ", auto: "מכירת רכב",
  realestate: "נדל״ן", phone: "מכירות טלפוניות", ethics: "אתיקה", b2b: "B2B",
};

export const QTYPE_LABEL: Record<string, string> = {
  mcq: "אמריקאית", scenario: "תרחיש", script_completion: "השלמת תסריט", error_spotting: "זיהוי טעות", open: "שאלה פתוחה",
};

export const SCRIPT_TYPE_LABEL: Record<ScriptType, string> = {
  inbound_lead: "ליד נכנס", cold_call: "שיחה קרה", meeting_setup: "תיאום פגישה", followup: "פולואפ",
  no_answer: "לקוח שלא עונה", after_quote: "אחרי הצעת מחיר", after_meeting: "אחרי פגישה", closing: "סגירת עסקה",
  negotiation: "משא ומתן", upsell: "מכירה משלימה", retention: "שימור לקוח", whatsapp: "הודעות WhatsApp",
};

/** Specialization tracks: ordered modules that link to existing content. */
export interface Track {
  id: string;
  title: string;
  industry: string;
  summary: string;
  modules: { title: string; kind: "quiz" | "objection" | "simulation" | "script"; ref: string; note: string }[];
}

export const TRACKS: Track[] = [
  {
    id: "auto", title: "מכירת רכב", industry: "auto",
    summary: "מהליד באתר ועד מסירת המפתח: טרייד אין, מימון, מחיר, נסיעת מבחן וסגירה באולם התצוגה.",
    modules: [
      { title: "יסודות מכירת רכב", kind: "quiz", ref: "topic:auto", note: "בוחן 10 שאלות על תהליך המכירה בסוכנות" },
      { title: "תיאום נסיעת מבחן מליד", kind: "script", ref: "type:meeting_setup:auto", note: "עץ שיחה לתיאום הגעה" },
      { title: "התנגדויות טרייד אין", kind: "objection", ref: "search:טרייד", note: "תרגול ערך הרכב הישן" },
      { title: "התנגדויות מימון", kind: "objection", ref: "category:financing", note: "ריבית, בלון, החזר חודשי" },
      { title: "לקוח שמחפש רק מחיר", kind: "simulation", ref: "price_only:auto:2", note: "סימולציה בדרגה 2" },
      { title: "משא ומתן בסוכנות", kind: "script", ref: "type:negotiation:auto", note: "טרייד אין ומימון באולם" },
      { title: "משווה מתחרים", kind: "simulation", ref: "comparer:auto:4", note: "סימולציה בדרגה 4" },
      { title: "מבחן מסכם", kind: "quiz", ref: "topic:auto", note: "ציון מעבר 80" },
    ],
  },
  {
    id: "realestate", title: "נדל״ן", industry: "realestate",
    summary: "בירור צרכים של משפחות ומשקיעים, טיפול בחששות מימון וסגירת פגישת חתימה.",
    modules: [
      { title: "יסודות נדל״ן", kind: "quiz", ref: "topic:realestate", note: "בוחן ידע" },
      { title: "לקוחה מתלבטת", kind: "simulation", ref: "hesitant:realestate:2", note: "בניית ביטחון" },
      { title: "התנגדויות תזמון", kind: "objection", ref: "category:timing", note: "״נחכה שהמחירים ירדו״" },
      { title: "התנגדות נסתרת", kind: "simulation", ref: "hidden:realestate:4", note: "מי עוד מחליט?" },
    ],
  },
  {
    id: "phone", title: "מכירות טלפוניות", industry: "phone",
    summary: "פתיחה ב-10 שניות, שיחה קרה, לקוח שממהר ופולואפ אפקטיבי.",
    modules: [
      { title: "יסודות שיחה טלפונית", kind: "quiz", ref: "topic:phone", note: "בוחן ידע" },
      { title: "שיחה קרה", kind: "script", ref: "type:cold_call", note: "עץ שיחה" },
      { title: "לקוח שממהר", kind: "simulation", ref: "rushed:phone:3", note: "תמציתיות" },
      { title: "פולואפ", kind: "script", ref: "type:followup", note: "חזרה ללקוח" },
    ],
  },
  {
    id: "insurance", title: "ביטוח ופיננסים", industry: "insurance",
    summary: "אמון, שקיפות ופישוט מוצרים מורכבים בלי להפחיד ובלי להבטיח מה שאי אפשר.",
    modules: [
      { title: "אתיקה במכירה", kind: "quiz", ref: "topic:ethics", note: "בוחן" },
      { title: "לא סומכת על אנשי מכירות", kind: "simulation", ref: "distrust:insurance:3", note: "שקיפות" },
      { title: "התנגדויות אמון", kind: "objection", ref: "category:trust", note: "תרגול" },
    ],
  },
  {
    id: "services", title: "מכירת שירותים", industry: "services",
    summary: "מכירת תוצאה ולא שעות: הגדרת מדדים, ניהול ציפיות ושימור.",
    modules: [
      { title: "הצגת ערך", kind: "quiz", ref: "topic:value", note: "בוחן" },
      { title: "סקפטי", kind: "simulation", ref: "skeptic:services:3", note: "הוכחות ונתונים" },
      { title: "שימור לקוח", kind: "script", ref: "type:retention", note: "עץ שיחה" },
    ],
  },
  {
    id: "b2b", title: "מכירות B2B", industry: "b2b",
    summary: "מכירה לצוותי החלטה, ניהול מחזור מכירה ארוך ובניית מקרה עסקי.",
    modules: [
      { title: "יסודות B2B", kind: "quiz", ref: "topic:b2b", note: "בוחן" },
      { title: "התנגדויות סמכות", kind: "objection", ref: "category:authority", note: "מי עוד מחליט" },
      { title: "מוכן לסגור", kind: "simulation", ref: "ready:b2b:4", note: "לא לדלג על תהליך" },
    ],
  },
  {
    id: "retail", title: "מכירות פרונטליות", industry: "retail",
    summary: "קבלת פנים, קריאת לקוח בחנות, הדגמה ומכירה משלימה.",
    modules: [
      { title: "פתיחת שיחה", kind: "quiz", ref: "topic:opening", note: "בוחן" },
      { title: "מכירה משלימה", kind: "script", ref: "type:upsell", note: "עץ שיחה" },
      { title: "תקציב מוגבל", kind: "simulation", ref: "budget:retail:2", note: "התאמה ליכולת" },
    ],
  },
];
