"use client";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { Timer } from "lucide-react";
import { submitQuiz } from "@/app/actions/quiz";
import type { PublicQuestion } from "@/lib/quiz";
import { Button, Panel, Progress, Textarea, cn } from "./ui";

const TYPE: Record<string, string> = { mcq: "אמריקאית", scenario: "תרחיש", script_completion: "השלמת תסריט", error_spotting: "זיהוי טעות", open: "שאלה פתוחה" };

export function QuizTaker({ attemptId, questions, deadline }: { attemptId: string; questions: PublicQuestion[]; deadline: number | null }) {
  const key = `smai-quiz-${attemptId}`;
  const [answers, setAnswers] = useState<Record<string, string | number | null>>({});
  const [i, setI] = useState(0);
  const [left, setLeft] = useState<number | null>(deadline ? Math.max(0, Math.round((deadline - Date.now()) / 1000)) : null);
  const [pending, start] = useTransition();
  const submitted = useRef(false);

  useEffect(() => { try { const s = localStorage.getItem(key); if (s) setAnswers(JSON.parse(s)); } catch {} }, [key]);
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(answers)); } catch {} }, [answers, key]);

  const submit = useCallback(() => {
    if (submitted.current) return;
    submitted.current = true;
    start(async () => {
      try { localStorage.removeItem(key); } catch {}
      await submitQuiz(attemptId, answers);
    });
  }, [answers, attemptId, key]);

  useEffect(() => {
    if (!deadline) return;
    const t = setInterval(() => {
      const l = Math.max(0, Math.round((deadline - Date.now()) / 1000));
      setLeft(l);
      if (l === 0) { clearInterval(t); submit(); }
    }, 1000);
    return () => clearInterval(t);
  }, [deadline, submit]);

  const q = questions[i];
  const answered = questions.filter((x) => answers[x.id] !== undefined && answers[x.id] !== "" && answers[x.id] !== null).length;
  const set = (v: string | number) => setAnswers((a) => ({ ...a, [q.id]: v }));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_260px] gap-5 items-start">
      <Panel className="p-5 sm:p-6">
        <div className="flex items-center justify-between text-sm text-muted">
          <span>שאלה {i + 1} מתוך {questions.length} · {TYPE[q.type]}</span>
          {left !== null && (
            <span className={cn("num inline-flex items-center gap-1 font-semibold", left < 60 ? "text-sig-low" : "text-ink")} aria-live="off" role="timer">
              <Timer size={16} />{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
            </span>
          )}
        </div>
        <Progress value={((i + 1) / questions.length) * 100} className="mt-3" label="התקדמות במבחן" />

        <div key={q.id} className="mt-6 anim-rise">
          {q.scenario && <p className="bg-surface-2 rounded-[12px] px-4 py-3 text-[15px] whitespace-pre-line mb-4">{q.scenario}</p>}
          <h2 className="text-[19px] font-semibold leading-snug" id={`q-${q.id}`}>{q.prompt}</h2>
          {q.options ? (
            <div role="radiogroup" aria-labelledby={`q-${q.id}`} className="mt-4 space-y-2">
              {q.options.map((o, oi) => (
                <button key={oi} type="button" role="radio" aria-checked={answers[q.id] === (q.optionMap?.[oi] ?? oi)} onClick={() => set(q.optionMap?.[oi] ?? oi)}
                  className={cn("w-full text-start rounded-[12px] border px-4 py-3 text-[15px] transition-colors flex gap-3",
                    answers[q.id] === (q.optionMap?.[oi] ?? oi) ? "border-primary ring-1 ring-primary bg-primary-soft font-semibold" : "border-line hover:border-muted/50")}>
                  <span className={cn("mt-0.5 w-5 h-5 shrink-0 rounded-full border-2 grid place-items-center", answers[q.id] === (q.optionMap?.[oi] ?? oi) ? "border-primary" : "border-line")} aria-hidden>
                    {answers[q.id] === (q.optionMap?.[oi] ?? oi) && <span className="w-2.5 h-2.5 rounded-full bg-primary" />}
                  </span>
                  {o}
                </button>
              ))}
            </div>
          ) : (
            <div className="mt-4">
              <label htmlFor={`a-${q.id}`} className="sr-only">התשובה שלך</label>
              <Textarea id={`a-${q.id}`} rows={6} maxLength={2000} value={String(answers[q.id] ?? "")} onChange={(e) => set(e.target.value)} placeholder="כתבו את התשובה שלכם…" />
            </div>
          )}
        </div>

        <div className="flex justify-between gap-2 mt-8">
          <Button variant="secondary" onClick={() => setI((x) => Math.max(0, x - 1))} disabled={i === 0}>הקודמת</Button>
          {i < questions.length - 1
            ? <Button onClick={() => setI((x) => x + 1)}>הבאה</Button>
            : <Button onClick={submit} disabled={pending}>{pending ? "בודק…" : "הגשת המבחן"}</Button>}
        </div>
      </Panel>

      <Panel className="p-5">
        <div className="text-sm text-muted mb-3">ענית על <span className="num font-semibold text-ink">{answered}</span> מתוך {questions.length}</div>
        <nav aria-label="מעבר בין שאלות" className="grid grid-cols-6 gap-1.5">
          {questions.map((x, xi) => {
            const done = answers[x.id] !== undefined && answers[x.id] !== "";
            return (
              <button key={x.id} onClick={() => setI(xi)} aria-label={`שאלה ${xi + 1}${done ? ", נענתה" : ""}`} aria-current={xi === i ? "step" : undefined}
                className={cn("num h-9 rounded-[8px] text-sm font-semibold border",
                  xi === i ? "border-primary bg-primary text-primary-ink" : done ? "border-transparent bg-primary-soft text-primary" : "border-line text-muted hover:bg-surface-2")}>
                {xi + 1}
              </button>
            );
          })}
        </nav>
        <Button variant="soft" className="w-full mt-5" onClick={submit} disabled={pending}>{pending ? "בודק…" : "הגשה עכשיו"}</Button>
        {answered < questions.length && <p className="text-[12px] text-muted mt-2">שאלות שלא נענו ייחשבו שגויות.</p>}
      </Panel>
    </div>
  );
}
