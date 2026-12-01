import type { Turn } from "./sim/engine";

const REP = /^(איש מכירות|אשת מכירות|מוכר|מוכרת|נציג|נציגה|סוכן|סוכנת|אני|rep|agent|seller|a)\s*[:：\-–]\s*/i;
const CUS = /^(לקוח|לקוחה|customer|client|b)\s*[:：\-–]\s*/i;

/** Parse a pasted transcript into turns. Returns whether speaker labels were detected. */
export function parseTranscript(raw: string): { turns: Turn[]; labeled: boolean } {
  const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const turns: Turn[] = [];
  let labeled = false;
  lines.forEach((line, i) => {
    let speaker: "rep" | "customer" | null = null;
    let text = line;
    if (REP.test(line)) { speaker = "rep"; text = line.replace(REP, ""); labeled = true; }
    else if (CUS.test(line)) { speaker = "customer"; text = line.replace(CUS, ""); labeled = true; }
    if (!speaker) {
      if (labeled && turns.length) { turns[turns.length - 1].text += " " + line; return; }
      speaker = i % 2 === 0 ? "rep" : "customer";
    }
    if (text) turns.push({ speaker, text, at: "" });
  });
  return { turns, labeled };
}
