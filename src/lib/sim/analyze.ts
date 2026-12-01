// Transparent, rule-based analysis of a sales rep utterance (Hebrew).
// Used by the demo simulation engine and by the heuristic scoring in reports.

const has = (t: string, words: string[]) => words.some((w) => t.includes(w));

export const LEX = {
  openQ: ["מה ", "איך", "למה", "ספר לי", "ספרי לי", "תספר", "תספרי", "מה חשוב", "באיזה", "מה הכי", "מה גרם", "מה היה", "מה עוד", "מה הסיבה", "מה מבחינתך"],
  closedQ: ["האם", "נכון?", "בסדר?", "מסכים?", "אוקיי?"],
  empathy: ["מבין", "מבינה", "הגיוני", "לגמרי", "צודק", "צודקת", "שומע אותך", "שומעת אותך", "ברור לי", "מובן", "אני מעריך", "אני מעריכה", "זה חשוב", "בצדק", "מכבד", "מכבדת", "מצטער", "מצטערת", "סליחה על"],
  value: ["ערך", "חוסך", "חיסכון", "יתרון", "תועלת", "בשבילך", "מתאים לך", "אחריות", "שירות", "בטיחות", "שקט נפשי", "בפועל", "מה שזה נותן", "ההבדל", "כלול", "נכלל", "תקבל", "תקבלי", "ירוויח", "תרוויח"],
  transparency: ["בכנות", "אני אגיד לך בדיוק", "שקוף", "שקיפות", "בלי אותיות קטנות", "החיסרון", "לא מתאים לכל", "אני לא אבטיח", "כתוב", "בכתב"],
  pressure: ["רק היום", "חייב להחליט", "תחליט עכשיו", "תחליטי עכשיו", "המבצע נגמר", "נשאר רק", "לא תמצא", "לא תמצאי", "אין מה לחשוב", "אתה מפסיד", "את מפסידה", "הזדמנות אחרונה", "עכשיו או never", "כולם קונים", "לפני שייגמר"],
  discount: ["הנחה", "אוריד לך", "אוריד את המחיר", "מחיר מיוחד", "ארד ב", "אתן לך הנחה"],
  close: ["נקבע", "נתאם", "לקבוע", "לסגור", "נסגור", "נתקדם", "מתי נוח", "לחתום", "להזמין", "נשריין", "לשריין", "מה דעתך שנ", "בוא נ", "בואי נ", "הצעד הבא", "לשלוח לך הצעה", "פגישה", "נסיעת מבחן", "נסיעה מבחן"],
  rapport: ["נעים מאוד", "שלום", "היי", "תודה", "מה שלומ", "שמי", "קוראים לי", "מדבר מ", "מדברת מ"],
  permission: ["יש לך דקה", "זה זמן טוב", "נוח לך לדבר", "אפשר לשאול", "מתאים לך לדבר"],
  summarize: ["אם הבנתי נכון", "אז מה שאתה אומר", "אז מה שאת אומרת", "רק לוודא", "כלומר", "אם אני מסכם", "אז בעצם"],
  badmouth: ["המתחרים שקרנים", "הם רמאים", "אצלם זבל", "הם עובדים עליך", "אל תאמין להם"],
  isolate: ["חוץ מ", "מלבד", "אם נפתור את", "זה הדבר היחיד", "יש עוד משהו"],
  story: ["לקוח שלי", "לקוחה שלי", "היה לי לקוח", "היתה לי לקוחה", "לקוחות אחרים", "הרבה לקוחות"],
  nextStep: ["מחר", "ביום", "בשעה", "השבוע", "אחזור אליך", "אחזור אלייך", "אשלח לך", "אשלח לך"],
};

export interface Features {
  words: number;
  isQuestion: boolean;
  openQ: boolean;
  closedQ: boolean;
  empathy: boolean;
  value: boolean;
  transparency: boolean;
  pressure: boolean;
  discount: boolean;
  close: boolean;
  rapport: boolean;
  permission: boolean;
  summarize: boolean;
  badmouth: boolean;
  isolate: boolean;
  story: boolean;
  nextStep: boolean;
  monologue: boolean;
}

export function features(raw: string): Features {
  const t = " " + raw.replace(/\s+/g, " ").trim() + " ";
  const words = raw.trim().split(/\s+/).filter(Boolean).length;
  const isQuestion = t.includes("?") || has(t, LEX.openQ) || has(t, LEX.closedQ);
  return {
    words,
    isQuestion,
    openQ: has(t, LEX.openQ) && (t.includes("?") || has(t, ["ספר לי", "ספרי לי", "תספר", "תספרי"])),
    closedQ: has(t, LEX.closedQ),
    empathy: has(t, LEX.empathy),
    value: has(t, LEX.value),
    transparency: has(t, LEX.transparency),
    pressure: has(t, LEX.pressure),
    discount: has(t, LEX.discount),
    close: has(t, LEX.close),
    rapport: has(t, LEX.rapport),
    permission: has(t, LEX.permission),
    summarize: has(t, LEX.summarize),
    badmouth: has(t, LEX.badmouth),
    isolate: has(t, LEX.isolate),
    story: has(t, LEX.story),
    nextStep: has(t, LEX.nextStep),
    monologue: words > 70,
  };
}

export function keywordHits(text: string, keywords: string[]) {
  return keywords.filter((k) => text.includes(k));
}
