// Demo simulation engine — deterministic, rule-based customer behaviour.
// Clearly labelled in the UI as "מנוע הדגמה". When ANTHROPIC_API_KEY is configured the
// AI engine (ai.ts) generates customer replies, while this state machine still tracks state.

import type { Objection, ObjectionCategory } from "@/content/types";
import { features, keywordHits, type Features } from "./analyze";
import { personaById, type Persona } from "./personas";

export interface Turn {
  speaker: "rep" | "customer";
  text: string;
  at: string;
  trust?: number;
}

export interface RaisedObjection {
  category: ObjectionCategory;
  text: string;
  keywords: string[];
  handled: boolean;
  hidden?: boolean;
  objectionId?: string;
}

export interface SimState {
  trust: number;
  patienceLeft: number;
  turn: number;
  needsAsked: number;
  valueShown: number;
  closeAttempts: number;
  pressureCount: number;
  monologues: number;
  raised: RaisedObjection[];
  hiddenRevealed: boolean;
  outcome: null | "won" | "lost";
  trustHistory: number[];
  used: string[];
}

const NEEDS: Record<string, string[]> = {
  auto: [
    "אני נוסע בערך 60 ק״מ ביום לעבודה, ויש לי שני ילדים קטנים. בטיחות וחיסכון הם הכי חשובים לי.",
    "הרכב הנוכחי שלי בן שבע, והוא מתחיל לעשות בעיות. אני רוצה משהו אמין שלא אצטרך לחשוב עליו.",
    "יש לי רכב ישן שאני רוצה למסור בטרייד אין, ואני מנסה להבין כמה אצטרך להוסיף.",
    "חשוב לי תא מטען גדול, אנחנו נוסעים הרבה לצפון בסופי שבוע.",
  ],
  realestate: [
    "אנחנו זוג עם תינוק, ומחפשים משהו לטווח ארוך, קרוב לגנים ולתחבורה.",
    "יש לנו הון עצמי של בערך 30 אחוז, והמשכנתא היא מה שהכי מלחיץ אותנו.",
    "חשוב לנו שקט ומרפסת. העבודה שלי מהבית.",
  ],
  insurance: [
    "יש לי ביטוח דרך העבודה, אבל אני לא בטוח מה הוא באמת מכסה.",
    "אחרי שאבא שלי חלה, הבנתי שאני חייב לסדר את הנושא למשפחה.",
    "אני משלם כבר הרבה על ביטוחים ואני לא רוצה כפילויות.",
  ],
  services: [
    "יש לי עסק קטן, ואין לי זמן לטפל בשיווק בעצמי.",
    "ניסינו פעם ספק אחר ולא ראינו תוצאות. אני רוצה לדעת מה מודדים.",
    "הלקוחות שלנו מגיעים בעיקר מהמלצות, ואנחנו רוצים מקור נוסף.",
  ],
  b2b: [
    "יש לנו 20 אנשי מכירות, וכל אחד עובד באקסל משלו. אין לי תמונה מלאה.",
    "ההנהלה רוצה דוחות שבועיים, וכרגע זה לוקח לי יום שלם להכין אותם.",
    "ניסינו מערכת אחרת והעובדים לא אימצו אותה.",
  ],
  phone: [
    "אנחנו ארבע נפשות, כולם עם סמארטפון, ואני משלם יותר מדי כל חודש.",
    "האינטרנט בבית נופל בערב, וזה מה שהכי מעצבן אותי.",
  ],
  retail: [
    "יש לנו סלון קטן, וחשוב לנו משהו נוח שגם עמיד לילדים.",
    "אני מחפשת משהו שיחזיק שנים, לא רק יפה בחנות.",
  ],
  general: [
    "אני מחפש פתרון שיחסוך לי זמן וכאב ראש.",
    "חשוב לי שיהיה מישהו זמין אם יש בעיה.",
  ],
};

const ACK_HANDLED = ["אוקיי, זה הגיוני.", "טוב, זה עונה לי על משהו.", "בסדר, ככה זה נשמע אחרת.", "אוקיי, אני מבין יותר עכשיו."];
const NOT_YET = ["רגע, עוד לא סיימנו לדבר על זה.", "אני לא שם עדיין.", "לפני שנתקדם, יש לי עוד משהו."];

function pick(pool: string[], used: string[], seed: number): string {
  const fresh = pool.filter((l) => !used.includes(l));
  const src = fresh.length ? fresh : pool;
  return src[seed % src.length];
}

export function requiredObjections(difficulty: number) {
  return Math.min(3, Math.ceil(difficulty / 2)); // 1,1,2,2,3
}

export function initialState(persona: Persona, difficulty: number): SimState {
  const trust = Math.max(5, persona.initialTrust - (difficulty - 3) * 5);
  return {
    trust,
    patienceLeft: persona.patience + Math.max(0, 3 - difficulty),
    turn: 0,
    needsAsked: 0,
    valueShown: 0,
    closeAttempts: 0,
    pressureCount: 0,
    monologues: 0,
    raised: [],
    hiddenRevealed: false,
    outcome: null,
    trustHistory: [trust],
    used: [],
  };
}

export function openingLine(persona: Persona, seed: number) {
  return persona.openers[seed % persona.openers.length];
}

function objectionFor(
  persona: Persona,
  state: SimState,
  lib: Objection[],
  industry: string,
  forced?: Objection,
): RaisedObjection | null {
  if (forced && !state.raised.some((r) => r.objectionId === forced.id)) {
    return { category: forced.category, text: forced.text, keywords: forced.keywords, handled: false, objectionId: forced.id };
  }
  const usedCats = state.raised.map((r) => r.category);
  const cats = persona.objectionPool.filter((c) => !usedCats.includes(c));
  for (const cat of cats.length ? cats : persona.objectionPool) {
    const candidates = lib.filter(
      (o) => o.category === cat && (o.industries.includes(industry as never) || o.industries.includes("general")) &&
        !state.raised.some((r) => r.objectionId === o.id),
    );
    const pool = candidates.length ? candidates : lib.filter((o) => o.category === cat);
    if (pool.length) {
      const o = pool[(state.turn * 7 + state.trust) % pool.length];
      return { category: o.category, text: o.text, keywords: o.keywords, handled: false, objectionId: o.id };
    }
  }
  return null;
}

function handles(f: Features, text: string, o: RaisedObjection) {
  const hits = keywordHits(text, o.keywords).length;
  const acknowledges = f.empathy || f.summarize || f.isQuestion;
  const substance = f.value || f.transparency || f.openQ || f.story || f.isolate;
  return !f.pressure && !f.badmouth && ((acknowledges && substance) || hits >= 2 || (hits >= 1 && acknowledges));
}

export interface StepResult {
  reply: string;
  state: SimState;
  signals: string[]; // short coaching signals for the live meter
}

export function step(
  personaId: string,
  difficulty: number,
  industry: string,
  prev: SimState,
  repText: string,
  lib: Objection[],
  forced?: Objection,
): StepResult {
  const persona = personaById(personaId);
  const s: SimState = JSON.parse(JSON.stringify(prev));
  const f = features(repText);
  s.turn++;
  const seed = s.turn * 13 + repText.length;
  const signals: string[] = [];
  const gainScale = 1.25 - difficulty * 0.1; // 1.15 .. 0.75

  let delta = 0;
  if (f.openQ) { delta += 6; signals.push("שאלה פתוחה"); }
  else if (f.isQuestion) delta += 2;
  if (f.empathy) { delta += 5; signals.push("אמפתיה"); }
  if (f.summarize) { delta += 4; signals.push("שיקוף"); }
  if (f.transparency) { delta += 5; signals.push("שקיפות"); }
  if (f.story) delta += 2;
  if (f.value) { s.valueShown++; delta += s.needsAsked > 0 ? 4 : 1; if (s.needsAsked > 0) signals.push("ערך מותאם"); }
  if (f.rapport && s.turn <= 2) delta += 2;
  if (f.permission && s.turn <= 2) delta += 3;
  delta = Math.min(delta * gainScale, 9 + (5 - difficulty) * 2);
  if (f.pressure) { delta -= 12; s.pressureCount++; signals.push("לחץ"); }
  if (f.badmouth) { delta -= 8; signals.push("השמצת מתחרים"); }
  if (f.monologue) { delta -= 6; s.monologues++; signals.push("מונולוג"); }
  if (f.discount && s.valueShown === 0) { delta -= 5; signals.push("הנחה לפני ערך"); }

  s.patienceLeft -= 1 + (f.pressure ? 2 : 0) + (f.monologue ? 1 : 0);
  if (f.openQ && s.trust > 40) s.patienceLeft += 1;

  // Objection handling
  const pending = s.raised.find((r) => !r.handled);
  let handledNow = false;
  if (pending && handles(f, repText, pending)) {
    pending.handled = true;
    handledNow = true;
    delta += 5;
    signals.push("טיפול בהתנגדות");
  }
  if (f.openQ) s.needsAsked++;

  s.trust = Math.max(0, Math.min(100, Math.round(s.trust + delta)));

  // Hidden objection reveal
  const hidden = persona.hidden;
  const wantsHidden = /מה עוד|יש עוד משהו|מה באמת|מה מפריע|מה מטריד|מה עוצר/.test(repText);
  if (hidden && !s.hiddenRevealed && ((s.trust >= 55 && (f.openQ || f.summarize || f.empathy) && s.needsAsked >= 2) || (wantsHidden && s.trust >= 45))) {
    s.hiddenRevealed = true;
    s.raised.push({ category: hidden.category, text: hidden.reveal, keywords: hidden.keywords, handled: false, hidden: true });
    signals.push("התנגדות נסתרת נחשפה");
    return finish(s, hidden.reveal, signals);
  }

  const say = (line: string) => finish(s, line, signals);

  if (f.pressure) {
    if (s.trust < 15 || s.pressureCount >= 3) { s.outcome = "lost"; return say(pick(persona.leave, s.used, seed)); }
    return say(pick(persona.pushback, s.used, seed));
  }
  if (s.patienceLeft <= 0 || s.trust <= 0) {
    s.outcome = "lost";
    return say(pick(persona.leave, s.used, seed));
  }

  if (f.close) {
    s.closeAttempts++;
    const threshold = 50 + difficulty * 5 + persona.closeBias;
    const allHandled = s.raised.every((r) => r.handled);
    const enoughObjections = s.raised.length >= requiredObjections(difficulty);
    const hiddenOk = !hidden || difficulty < 3 || (s.hiddenRevealed && s.raised.filter((r) => r.hidden).every((r) => r.handled));
    if (s.trust >= threshold && allHandled && enoughObjections && hiddenOk && s.needsAsked >= 1) {
      s.outcome = "won";
      return say(pick(persona.agree, s.used, seed));
    }
    const stillPending = s.raised.find((r) => !r.handled);
    if (stillPending) return say(`${pick(NOT_YET, s.used, seed)} ${stillPending.text}`);
    if (!enoughObjections) {
      const o = objectionFor(persona, s, lib, industry, forced);
      if (o) { s.raised.push(o); signals.push("התנגדות חדשה"); return say(o.text); }
    }
    if (hidden && !hiddenOk) return say(pick(persona.pushback, s.used, seed));
    return say(`${pick(NOT_YET, s.used, seed)} ${pick(persona.questions, s.used, seed)}`);
  }

  if (f.monologue) return say(pick(persona.monologue, s.used, seed));

  const prefix = handledNow ? pick(ACK_HANDLED, s.used, seed) + " " : "";

  // Raise objections dynamically, starting from turn 2
  const shouldObject =
    !s.raised.some((r) => !r.handled) &&
    s.raised.filter((r) => !r.hidden).length < requiredObjections(difficulty) &&
    s.turn >= 2 && (s.turn % 2 === 0 || forced);
  if (shouldObject) {
    const o = objectionFor(persona, s, lib, industry, forced);
    if (o) { s.raised.push(o); signals.push("התנגדות חדשה"); return say(prefix + o.text); }
  }

  const unresolved = s.raised.find((r) => !r.handled);
  if (unresolved && !handledNow && s.turn % 2 === 1) return say(`אבל עדיין, ${unresolved.text}`);

  if (f.openQ) {
    const needs = NEEDS[industry] ?? NEEDS.general;
    return say(prefix + pick(needs, s.used, seed));
  }
  if (f.value && s.needsAsked === 0) return say(prefix + "אתה מספר לי הרבה, אבל אתה בכלל יודע מה אני צריך?");
  if (s.turn % 3 === 0) return say(prefix + pick(persona.questions, s.used, seed));
  return say(prefix + pick(persona.smallTalk, s.used, seed));
}

function finish(s: SimState, reply: string, signals: string[]): StepResult {
  s.used.push(reply);
  s.trustHistory.push(s.trust);
  return { reply, state: s, signals };
}

export function customerMood(trust: number) {
  if (trust >= 70) return "פתוח ומעורב";
  if (trust >= 50) return "מקשיב";
  if (trust >= 30) return "זהיר";
  if (trust >= 15) return "חשדן";
  return "על סף ניתוק";
}
