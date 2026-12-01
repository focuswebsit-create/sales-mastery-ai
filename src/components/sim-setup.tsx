"use client";
import { useState } from "react";
import { useFormStatus } from "react-dom";
import { MessagesSquare, Mic } from "lucide-react";
import { startSimulation } from "@/app/actions/sim";
import { Button, Input, Label, Panel, Select, cn } from "./ui";

const DIFF = [
  { v: 1, label: "מתחיל", note: "לקוח סבלני, התנגדות אחת" },
  { v: 2, label: "בסיסי", note: "התנגדות אחת, סבלנות טובה" },
  { v: 3, label: "בינוני", note: "שתי התנגדויות, התנגדות נסתרת" },
  { v: 4, label: "מתקדם", note: "אמון נמוך יותר, פחות סבלנות" },
  { v: 5, label: "מומחה", note: "שלוש התנגדויות, רף סגירה גבוה" },
];

export function SimSetup({
  personas, defaults, productDefaults,
}: {
  personas: { id: string; label: string; short: string; description: string; trust: number }[];
  defaults: { persona: string; difficulty: number; industry: string; product: string; objection: { id: string; text: string } | null };
  productDefaults: Record<string, string>;
}) {
  const [persona, setPersona] = useState(defaults.persona);
  const [difficulty, setDifficulty] = useState(defaults.difficulty);
  const [industry, setIndustry] = useState(defaults.industry);
  const [product, setProduct] = useState(defaults.product);
  const [mode, setMode] = useState<"chat" | "voice">("chat");
  const sel = personas.find((p) => p.id === persona);

  return (
    <form action={startSimulation} className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-5 items-start">
      <input type="hidden" name="persona" value={persona} />
      <input type="hidden" name="difficulty" value={difficulty} />
      <input type="hidden" name="mode" value={mode} />
      {defaults.objection && <input type="hidden" name="objection" value={defaults.objection.id} />}

      <Panel className="p-5">
        <h2 className="font-semibold text-[17px] mb-3" id="persona-label">סוג הלקוח</h2>
        <div role="radiogroup" aria-labelledby="persona-label" className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {personas.map((p) => (
            <button type="button" role="radio" aria-checked={persona === p.id} key={p.id} onClick={() => setPersona(p.id)}
              className={cn("text-start rounded-[12px] border px-3.5 py-3 transition-colors",
                persona === p.id ? "border-primary bg-primary-soft" : "border-line hover:bg-surface-2")}>
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">{p.label}</span>
                <TrustPips value={p.trust} />
              </div>
              <div className="text-[13px] text-muted mt-0.5">{p.short}</div>
            </button>
          ))}
        </div>

        <h2 className="font-semibold text-[17px] mt-7 mb-3" id="diff-label">דרגת קושי</h2>
        <div role="radiogroup" aria-labelledby="diff-label" className="grid grid-cols-5 gap-1.5">
          {DIFF.map((d) => (
            <button type="button" role="radio" aria-checked={difficulty === d.v} key={d.v} onClick={() => setDifficulty(d.v)}
              className={cn("rounded-[10px] border py-2.5 text-center transition-colors",
                difficulty === d.v ? "border-primary bg-primary text-primary-ink" : "border-line hover:bg-surface-2")}>
              <div className="num font-semibold text-lg leading-none">{d.v}</div>
              <div className="text-[12px] mt-1">{d.label}</div>
            </button>
          ))}
        </div>
        <p className="text-[13px] text-muted mt-2">{DIFF[difficulty - 1].note}</p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-7">
          <div>
            <Label htmlFor="industry">ענף</Label>
            <Select id="industry" name="industry" value={industry} onChange={(e) => { setIndustry(e.target.value); setProduct(productDefaults[e.target.value] ?? ""); }}>
              <option value="auto">רכב</option>
              <option value="realestate">נדל״ן</option>
              <option value="insurance">ביטוח ופיננסים</option>
              <option value="services">שירותים</option>
              <option value="b2b">B2B</option>
              <option value="phone">מכירות טלפוניות</option>
              <option value="retail">מכירות פרונטליות</option>
              <option value="general">כללי</option>
            </Select>
          </div>
          <div>
            <Label htmlFor="product">מה מוכרים</Label>
            <Input id="product" name="product" value={product} onChange={(e) => setProduct(e.target.value)} maxLength={200} />
          </div>
        </div>
      </Panel>

      <div className="space-y-4 lg:sticky lg:top-6">
        <Panel className="p-5">
          <div className="text-sm text-muted">הלקוח שלכם</div>
          <div className="text-xl font-semibold mt-0.5" style={{ fontFamily: "var(--font-display)" }}>{sel?.label}</div>
          <p className="text-[15px] mt-2">{sel?.description}</p>
          {defaults.objection && (
            <p className="mt-3 text-[14px] bg-surface-2 rounded-[10px] px-3 py-2">
              הלקוח יפתח בהתנגדות: <b>״{defaults.objection.text}״</b>
            </p>
          )}
          <div className="mt-5" role="radiogroup" aria-label="סוג תרגול">
            <div className="grid grid-cols-2 gap-1 p-1 bg-surface-2 rounded-[12px]">
              <button type="button" role="radio" aria-checked={mode === "chat"} onClick={() => setMode("chat")}
                className={cn("h-9 rounded-[9px] text-sm font-semibold flex items-center justify-center gap-1.5", mode === "chat" ? "bg-surface shadow-panel" : "text-muted")}>
                <MessagesSquare size={16} />צ׳אט
              </button>
              <button type="button" role="radio" aria-checked={mode === "voice"} onClick={() => setMode("voice")}
                className={cn("h-9 rounded-[9px] text-sm font-semibold flex items-center justify-center gap-1.5", mode === "voice" ? "bg-surface shadow-panel" : "text-muted")}>
                <Mic size={16} />קול
              </button>
            </div>
            {mode === "voice" && <p className="text-[13px] text-muted mt-2">מצב קול משתמש בזיהוי ובהקראה של הדפדפן (מומלץ Chrome). בדפדפן שלא תומך אפשר להמשיך בהקלדה.</p>}
          </div>
          <StartButton />
        </Panel>
      </div>
    </form>
  );
}

function StartButton() {
  const { pending } = useFormStatus();
  return <Button type="submit" size="lg" className="w-full mt-5" disabled={pending}>{pending ? "מכין את הלקוח…" : "התחלת שיחה"}</Button>;
}

function TrustPips({ value }: { value: number }) {
  const n = value >= 55 ? 3 : value >= 30 ? 2 : 1;
  const label = n === 3 ? "פתוח" : n === 2 ? "זהיר" : "סגור";
  return (
    <span className="flex items-center gap-1 text-[12px] text-muted" title={`אמון התחלתי: ${label}`}>
      <span className="flex gap-0.5" aria-hidden>
        {[1, 2, 3].map((i) => (
          <span key={i} className="w-1.5 h-3 rounded-full" style={{ background: i <= n ? (n === 3 ? "var(--sig-high)" : n === 2 ? "var(--sig-mid)" : "var(--sig-low)") : "var(--line)" }} />
        ))}
      </span>
      {label}
    </span>
  );
}
