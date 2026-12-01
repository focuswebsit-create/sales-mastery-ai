"use client";
import { useState, useTransition } from "react";
import { evaluateObjection, type PracticeFeedback } from "@/app/actions/practice";
import { Button, Textarea, ScoreDial, FormError } from "./ui";

export function ObjectionPractice({ objectionId }: { objectionId: string }) {
  const [answer, setAnswer] = useState("");
  const [fb, setFb] = useState<PracticeFeedback | null>(null);
  const [pending, start] = useTransition();

  return (
    <div className="mt-4">
      <label htmlFor="answer" className="sr-only">התשובה שלך</label>
      <Textarea id="answer" value={answer} onChange={(e) => setAnswer(e.target.value)} rows={5} maxLength={1500}
        placeholder="התשובה שלך ללקוח…" />
      <FormError msg={fb && !fb.ok ? fb.error : null} />
      <Button className="w-full mt-3" disabled={pending || answer.trim().length < 10}
        onClick={() => start(async () => setFb(await evaluateObjection(objectionId, answer)))}>
        {pending ? "בודק…" : "הערכת התשובה"}
      </Button>
      {fb?.ok && (
        <div className="mt-5 anim-rise" aria-live="polite">
          <div className="flex items-center gap-4">
            <ScoreDial score={fb.score!} size={96} />
            <p className="text-[13px] text-muted">{fb.engine === "claude" ? "הוערך על ידי Claude" : "הערכה לפי כללים שקופים: הכרה, שאלת בירור, ערך, צעד הבא ומילים מרכזיות."}</p>
          </div>
          {fb.good!.length > 0 && (
            <div className="mt-4">
              <div className="text-sm font-semibold text-sig-high-ink">מה עבד</div>
              <ul className="mt-1 space-y-1 text-[14px]">{fb.good!.map((g, i) => <li key={i}>{g}</li>)}</ul>
            </div>
          )}
          {fb.improve!.length > 0 && (
            <div className="mt-3">
              <div className="text-sm font-semibold text-sig-mid-ink">מה לשפר</div>
              <ul className="mt-1 space-y-1 text-[14px]">{fb.improve!.map((g, i) => <li key={i}>{g}</li>)}</ul>
            </div>
          )}
          <Button variant="secondary" className="w-full mt-4" onClick={() => { setFb(null); setAnswer(""); }}>ניסיון נוסף</Button>
        </div>
      )}
    </div>
  );
}
