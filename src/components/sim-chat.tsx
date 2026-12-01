"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { Mic, MicOff, Send, Volume2, VolumeX, Flag } from "lucide-react";
import { sendRepMessage, endSimulation } from "@/app/actions/sim";
import { Badge, Button, Panel, cn } from "./ui";

interface Msg { speaker: "rep" | "customer"; text: string }

type SR = { lang: string; interimResults: boolean; continuous: boolean; start(): void; stop(): void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null };

export function SimChat({
  simId, customerName, personaLabel, difficulty, initial, initialTrust, initialObjections, mode, engineLabel, maxChars,
}: {
  simId: string; customerName: string; personaLabel: string; difficulty: number; initial: Msg[]; initialTrust: number;
  initialObjections: { text: string; handled: boolean }[]; mode: "chat" | "voice"; engineLabel: string; maxChars: number;
}) {
  const [msgs, setMsgs] = useState<Msg[]>(initial);
  const [text, setText] = useState("");
  const [trust, setTrust] = useState(initialTrust);
  const [mood, setMood] = useState("");
  const [signals, setSignals] = useState<string[]>([]);
  const [objections, setObjections] = useState(initialObjections);
  const [ended, setEnded] = useState<null | "won" | "lost">(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [ending, startEnd] = useTransition();
  const [listening, setListening] = useState(false);
  const [speak, setSpeak] = useState(mode === "voice");
  const [voiceOk, setVoiceOk] = useState(false);
  const recRef = useRef<SR | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [msgs, pending]);
  useEffect(() => {
    const w = window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR };
    setVoiceOk(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition));
  }, []);
  useEffect(() => {
    if (speak && msgs.length === 1 && msgs[0].speaker === "customer") say(msgs[0].text);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function say(t: string) {
    if (!speak || typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const u = new SpeechSynthesisUtterance(t);
    u.lang = "he-IL";
    const v = speechSynthesis.getVoices().find((x) => x.lang.startsWith("he"));
    if (v) u.voice = v;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  }

  function send(raw?: string) {
    const t = (raw ?? text).trim();
    if (!t || pending || ended) return;
    setError(null);
    setMsgs((m) => [...m, { speaker: "rep", text: t }]);
    setText("");
    start(async () => {
      const res = await sendRepMessage(simId, t);
      if (!res.ok) {
        setError(res.error ?? "שליחת ההודעה נכשלה. נסו שוב.");
        setMsgs((m) => m.slice(0, -1));
        setText(t);
        return;
      }
      setMsgs((m) => [...m, { speaker: "customer", text: res.reply! }]);
      setTrust(res.trust!);
      setMood(res.mood!);
      setSignals(res.signals ?? []);
      setObjections(res.objections ?? []);
      if (res.ended) setEnded(res.outcome ?? null);
      say(res.reply!);
      inputRef.current?.focus();
    });
  }

  function toggleMic() {
    const w = window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR };
    const C = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!C) return;
    if (listening) { recRef.current?.stop(); return; }
    const rec = new C();
    rec.lang = "he-IL";
    rec.interimResults = true;
    rec.continuous = false;
    let finalText = "";
    rec.onresult = (e) => {
      let interim = "";
      for (let i = 0; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finalText += r[0].transcript; else interim += r[0].transcript;
      }
      setText(finalText + interim);
    };
    rec.onend = () => { setListening(false); if (finalText.trim()) send(finalText); };
    rec.onerror = (e) => { setListening(false); if (e.error === "not-allowed") setError("אין הרשאה למיקרופון. אפשרו גישה בדפדפן או המשיכו בהקלדה."); };
    recRef.current = rec;
    setListening(true);
    rec.start();
  }

  const color = trust >= 70 ? "var(--sig-high)" : trust >= 40 ? "var(--sig-mid)" : "var(--sig-low)";
  const ink = trust >= 70 ? "var(--sig-high-ink)" : trust >= 40 ? "var(--sig-mid-ink)" : "var(--sig-low-ink)";

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-5 items-start">
      <Panel className="flex flex-col h-[calc(100dvh-210px)] min-h-[460px] lg:h-[calc(100dvh-170px)]">
        <div className="flex items-center justify-between px-4 sm:px-5 py-3 border-b border-line">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-surface-2 grid place-items-center font-semibold" aria-hidden>{customerName.slice(0, 1)}</div>
            <div>
              <div className="font-semibold">{customerName}</div>
              <div className="text-[13px] text-muted">{personaLabel}, דרגה {difficulty}</div>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <div className="lg:hidden flex items-center gap-2 me-1" aria-hidden>
              <div className="w-14 h-1.5 rounded-full bg-surface-2 overflow-hidden">
                <div className="h-full rounded-full transition-[width,background-color] duration-700" style={{ width: `${trust}%`, background: color }} />
              </div>
              <span className="num text-sm font-semibold" style={{ color: ink }}>{trust}</span>
            </div>
            <button onClick={() => { setSpeak((v) => !v); if (speak) speechSynthesis?.cancel(); }}
              className="w-9 h-9 grid place-items-center rounded-[10px] hover:bg-surface-2 text-muted"
              aria-label={speak ? "השתקת הקראת הלקוח" : "הפעלת הקראת הלקוח"} aria-pressed={speak}>
              {speak ? <Volume2 size={18} /> : <VolumeX size={18} />}
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-3 scrollbar-thin" aria-live="polite" aria-label="שיחה">
          {msgs.map((m, i) => (
            <div key={i} className={cn("flex anim-rise", m.speaker === "rep" ? "justify-start" : "justify-end")}>
              <p className={cn("max-w-[85%] sm:max-w-[75%] px-3.5 py-2 text-[15px] leading-relaxed",
                m.speaker === "rep" ? "bg-primary text-primary-ink rounded-2xl rounded-ss-md" : "bg-surface-2 rounded-2xl rounded-se-md")}>
                <span className="sr-only">{m.speaker === "rep" ? "אתה: " : `${customerName}: `}</span>
                {m.text}
              </p>
            </div>
          ))}
          {pending && (
            <div className="flex justify-end" aria-label={`${customerName} מקליד`}>
              <span className="typing bg-surface-2 rounded-2xl px-4 py-3 flex gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-muted" /><span className="w-1.5 h-1.5 rounded-full bg-muted" /><span className="w-1.5 h-1.5 rounded-full bg-muted" />
              </span>
            </div>
          )}
          {ended && (
            <div className={cn("rounded-[12px] px-4 py-3 text-center font-semibold anim-rise", ended === "won" ? "bg-sig-high-soft text-sig-high-ink" : "bg-sig-low-soft text-sig-low-ink")}>
              {ended === "won" ? "הלקוח הסכים להתקדם. סיימו את השיחה כדי לראות משוב מלא." : "הלקוח סיים את השיחה. בדוח תראו מה אפשר לעשות אחרת."}
            </div>
          )}
          <div ref={endRef} />
        </div>

        <div className="border-t border-line p-3 sm:p-4">
          {error && <p role="alert" className="text-sm text-sig-low-ink font-semibold mb-2">{error}</p>}
          <form onSubmit={(e) => { e.preventDefault(); send(); }} className="flex items-end gap-2">
            {voiceOk && (
              <button type="button" onClick={toggleMic} disabled={!!ended}
                className={cn("shrink-0 w-11 h-11 grid place-items-center rounded-[10px] border", listening ? "bg-sig-low text-white border-sig-low" : "border-line hover:bg-surface-2")}
                aria-label={listening ? "עצירת הקלטה" : "דיבור במיקרופון"} aria-pressed={listening}>
                {listening ? <MicOff size={18} /> : <Mic size={18} />}
              </button>
            )}
            <label htmlFor="rep-input" className="sr-only">ההודעה שלך ללקוח</label>
            <textarea id="rep-input" ref={inputRef} value={text} onChange={(e) => setText(e.target.value)} maxLength={maxChars}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
              disabled={!!ended} rows={1} placeholder={ended ? "השיחה הסתיימה" : listening ? "מקשיב…" : "מה תגיד ללקוח?"}
              className="flex-1 resize-none max-h-32 min-h-11 rounded-[10px] border border-line bg-surface px-3 py-2.5 text-[15px] focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25" />
            <Button type="submit" className="h-11 w-11 !px-0 shrink-0" disabled={pending || !text.trim() || !!ended} aria-label="שליחה">
              <Send size={18} className="-scale-x-100" />
            </Button>
          </form>
        </div>
      </Panel>

      <div className="space-y-4">
        <Panel className="p-5">
          <div className="flex items-baseline justify-between">
            <span className="text-sm text-muted">אמון הלקוח</span>
            <span className="num text-2xl font-semibold" style={{ color: ink }}>{trust}</span>
          </div>
          <div className="h-2.5 rounded-full bg-surface-2 overflow-hidden mt-2" role="meter" aria-valuenow={trust} aria-valuemin={0} aria-valuemax={100} aria-label="אמון הלקוח">
            <div className="h-full rounded-full transition-[width,background-color] duration-700" style={{ width: `${trust}%`, background: color }} />
          </div>
          {mood && <div className="text-[13px] text-muted mt-2">הלקוח כרגע: <b className="text-ink">{mood}</b></div>}
          {signals.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-3" aria-label="מה זוהה בהודעה האחרונה">
              {signals.map((s) => (
                <Badge key={s} tone={["לחץ", "מונולוג", "השמצת מתחרים", "הנחה לפני ערך"].includes(s) ? "low" : s.includes("התנגדות") ? "mid" : "high"}>{s}</Badge>
              ))}
            </div>
          )}
        </Panel>

        <Panel className="p-5">
          <div className="text-sm font-semibold mb-2">התנגדויות שעלו</div>
          {objections.length ? (
            <ul className="space-y-2 text-[14px]">
              {objections.map((o, i) => (
                <li key={i} className="flex gap-2">
                  <span className={cn("mt-1.5 w-2 h-2 rounded-full shrink-0", o.handled ? "bg-sig-high" : "bg-sig-mid")} aria-hidden />
                  <span><span className="sr-only">{o.handled ? "טופלה: " : "פתוחה: "}</span>{o.text}</span>
                </li>
              ))}
            </ul>
          ) : <p className="text-[14px] text-muted">עוד לא עלו התנגדויות.</p>}
        </Panel>

        <form action={() => startEnd(() => endSimulation(simId))}>
          <Button type="submit" variant={ended ? "primary" : "secondary"} size="lg" className="w-full" disabled={ending}>
            <Flag size={18} />{ending ? "מנתח את השיחה…" : "סיום השיחה וקבלת משוב"}
          </Button>
        </form>
        <p className="text-[12px] text-muted text-center">{engineLabel}</p>
      </div>
    </div>
  );
}
