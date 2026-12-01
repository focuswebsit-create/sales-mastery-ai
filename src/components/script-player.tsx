"use client";
import { useMemo, useState } from "react";
import { RotateCcw, Lightbulb, Copy, Check } from "lucide-react";
import type { CallScript } from "@/content/types";
import { scriptCompleted } from "@/app/actions/scripts";
import { Button, Panel, cn } from "./ui";

export function ScriptPlayer({ script, scriptId }: { script: CallScript; scriptId: string }) {
  const nodes = useMemo(() => new Map(script.nodes.map((n) => [n.id, n])), [script]);
  const [path, setPath] = useState<{ node: string; choice?: string }[]>([{ node: script.start }]);
  const [done, setDone] = useState(false);
  const [copied, setCopied] = useState(false);
  const cur = nodes.get(path[path.length - 1].node);
  const isWa = script.type === "whatsapp";

  function choose(label: string, next: string | null) {
    const p = [...path];
    p[p.length - 1] = { ...p[p.length - 1], choice: label };
    if (next && nodes.get(next)) p.push({ node: next });
    else { setDone(true); scriptCompleted(scriptId).catch(() => {}); }
    setPath(p);
  }
  function back(idx: number) { setPath(path.slice(0, idx + 1).map((x, i) => (i === idx ? { node: x.node } : x))); setDone(false); }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-5 items-start">
      <Panel className="p-5 sm:p-6">
        <ol className="space-y-5" aria-label="מהלך השיחה">
          {path.map((step, idx) => {
            const n = nodes.get(step.node);
            if (!n) return null;
            const last = idx === path.length - 1 && !done;
            return (
              <li key={idx} className="anim-rise">
                <div className="flex gap-3">
                  <span className="num shrink-0 w-7 h-7 rounded-full bg-primary-soft text-primary grid place-items-center text-sm font-semibold" aria-hidden>{idx + 1}</span>
                  <div className="flex-1 min-w-0">
                    <div className="text-[13px] text-muted font-semibold">{isWa ? "ההודעה שלך" : "אתה אומר"}</div>
                    <p className={cn("text-[17px] leading-relaxed mt-0.5", isWa && "bg-sig-high-soft rounded-2xl rounded-ss-md px-4 py-2.5 whitespace-pre-line")}>{n.text}</p>
                    {n.tip && last && (
                      <p className="flex gap-2 text-[14px] text-muted mt-2"><Lightbulb size={16} className="shrink-0 mt-0.5 text-sig-mid-ink" aria-hidden /><span>{n.tip}</span></p>
                    )}
                    {step.choice && !last && (
                      <button onClick={() => back(idx)} className="mt-2 text-[14px] bg-surface-2 rounded-2xl rounded-se-md px-3.5 py-1.5 hover:ring-1 hover:ring-line" title="חזרה לנקודה הזו">
                        <span className="text-muted">הלקוח: </span>{step.choice}
                      </button>
                    )}
                    {last && (
                      <div className="mt-4">
                        <div className="text-[13px] text-muted font-semibold mb-2">{isWa ? "מה הלקוח ענה?" : "איך הלקוח הגיב?"}</div>
                        <div className="flex flex-col gap-2">
                          {n.options.map((o, oi) => (
                            <Button key={oi} variant="secondary" className="!justify-start text-start !h-auto py-2.5 whitespace-normal" onClick={() => choose(o.label, o.next)}>
                              {o.label}
                            </Button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
        {done && (
          <div className="mt-6 rounded-[12px] bg-sig-high-soft px-4 py-3 flex flex-wrap items-center justify-between gap-3 anim-rise">
            <span className="font-semibold text-sig-high-ink">סוף השיחה. נסו מסלול אחר כדי להתכונן לתגובות נוספות.</span>
            <Button variant="secondary" size="sm" onClick={() => { setPath([{ node: script.start }]); setDone(false); }}><RotateCcw size={16} />מההתחלה</Button>
          </div>
        )}
      </Panel>
      <Panel className="p-5 lg:sticky lg:top-6">
        <h2 className="font-semibold">מפת התסריט</h2>
        <p className="text-[13px] text-muted mt-1">{script.nodes.length} שלבים. השלבים שעברתם מסומנים.</p>
        <ul className="mt-3 space-y-1.5 text-[14px]">
          {script.nodes.map((n) => {
            const visited = path.some((p) => p.node === n.id);
            return (
              <li key={n.id} className={cn("flex gap-2", visited ? "text-ink" : "text-muted")}>
                <span className={cn("mt-1.5 w-2 h-2 rounded-full shrink-0", visited ? "bg-primary" : "bg-line")} aria-hidden />
                <span className="line-clamp-1">{n.text}</span>
              </li>
            );
          })}
        </ul>
        {cur && isWa && (
          <Button variant="soft" size="sm" className="w-full mt-4" onClick={() => { navigator.clipboard?.writeText(cur.text); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>
            {copied ? <Check size={16} /> : <Copy size={16} />}{copied ? "הועתק" : "העתקת ההודעה הנוכחית"}
          </Button>
        )}
        <Button variant="ghost" size="sm" className="w-full mt-2" onClick={() => { setPath([{ node: script.start }]); setDone(false); }}><RotateCcw size={16} />התחלה מחדש</Button>
      </Panel>
    </div>
  );
}
