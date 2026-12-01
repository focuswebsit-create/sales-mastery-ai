import type { Report } from "@/lib/sim/scoring";
import { Panel, PanelHeader, ScoreDial, Badge, toneOf, Progress } from "./ui";
import { TrustCurve } from "./charts";

export function ReportView({ report, extraTop }: { report: Report; extraTop?: React.ReactNode }) {
  return (
    <div className="space-y-5">
      <Panel className="p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row gap-6 sm:items-center">
          <ScoreDial score={report.overall} size={148} label="ציון כולל" />
          <div className="flex-1 min-w-0">
            {report.outcome !== "open" && (
              <Badge tone={report.outcome === "won" ? "high" : "low"} className="mb-2">
                {report.outcome === "won" ? "הלקוח הסכים להתקדם" : "הלקוח לא התקדם"}
              </Badge>
            )}
            {extraTop}
            {report.strengths.length > 0 && (
              <div className="mt-1">
                <div className="text-sm text-muted">מה עבד</div>
                <ul className="mt-1 space-y-1 text-[15px]">{report.strengths.map((s, i) => <li key={i}>{s}</li>)}</ul>
              </div>
            )}
            <div className="flex gap-6 mt-4 text-sm">
              <div><span className="text-muted">יחס דיבור: </span><b className="num">{report.talkRatio.rep}%</b> אתה · <b className="num">{report.talkRatio.customer}%</b> לקוח</div>
            </div>
          </div>
        </div>
      </Panel>

      <div className="grid lg:grid-cols-2 gap-5">
        <Panel>
          <PanelHeader title="פירוט לפי מיומנות" sub="כל ציון מגיע עם ההסבר שלו" />
          <ul className="px-5 pb-5 space-y-4">
            {report.categories.map((c) => (
              <li key={c.key}>
                <div className="flex justify-between items-baseline">
                  <span className="font-semibold">{c.label}</span>
                  <span className="num font-semibold">{c.score}</span>
                </div>
                <Progress value={c.score} tone={toneOf(c.score)} className="mt-1.5" label={c.label} />
                <p className="text-[13px] text-muted mt-1">{c.why}</p>
              </li>
            ))}
          </ul>
        </Panel>

        <div className="space-y-5">
          <Panel>
            <PanelHeader title="התוכנית לשיחה הבאה" />
            <ol className="px-5 pb-5 space-y-3 list-decimal ps-10 marker:text-muted marker:font-semibold">
              {report.plan.map((p, i) => <li key={i} className="text-[15px]">{p}</li>)}
            </ol>
          </Panel>
          {report.trustCurve.length > 1 && (
            <Panel>
              <PanelHeader title="עקומת האמון" sub="איך האמון של הלקוח השתנה בכל תור" />
              <div className="px-3 pb-4"><TrustCurve data={report.trustCurve} /></div>
            </Panel>
          )}
          {report.objections.length > 0 && (
            <Panel>
              <PanelHeader title="התנגדויות" />
              <ul className="px-5 pb-5 space-y-2 text-[15px]">
                {report.objections.map((o, i) => (
                  <li key={i} className="flex gap-2 items-start">
                    <Badge tone={o.handled ? "high" : "low"} className="shrink-0">{o.handled ? "טופלה" : "לא טופלה"}</Badge>
                    <span>{o.text}</span>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>
      </div>

      {report.weak.length > 0 && (
        <Panel>
          <PanelHeader title="משפטים לשיפור" sub="מה נאמר, למה זה חלש, ואיך אפשר לנסח אחרת" />
          <ul className="divide-y divide-line">
            {report.weak.map((w, i) => (
              <li key={i} className="px-5 py-4 grid md:grid-cols-2 gap-3">
                <div>
                  <div className="text-[13px] text-sig-low font-semibold">נאמר</div>
                  <p className="mt-0.5">״{w.text}״</p>
                  <p className="text-[13px] text-muted mt-1">{w.issue}</p>
                </div>
                <div className="md:border-s md:border-line md:ps-4">
                  <div className="text-[13px] text-sig-high font-semibold">ניסוח משופר</div>
                  <p className="mt-0.5">״{w.better}״</p>
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      {report.missedQuestions.length > 0 && (
        <Panel>
          <PanelHeader title="שאלות שלא נשאלו" sub="שאלות בירור שכדאי לשלב בפעם הבאה" />
          <ul className="px-5 pb-5 grid sm:grid-cols-2 gap-2">
            {report.missedQuestions.map((q, i) => <li key={i} className="bg-surface-2 rounded-[10px] px-3 py-2 text-[15px]">{q}</li>)}
          </ul>
        </Panel>
      )}

      <p className="text-[13px] text-muted max-w-[80ch]"><b>איך חושב הציון:</b> {report.method}</p>
    </div>
  );
}

export function Transcript({ turns, customerName }: { turns: { speaker: string; text: string }[]; customerName: string }) {
  return (
    <ol className="space-y-2.5">
      {turns.map((t, i) => (
        <li key={i} className={t.speaker === "rep" ? "flex justify-start" : "flex justify-end"}>
          <p className={t.speaker === "rep" ? "max-w-[85%] bg-primary-soft rounded-2xl rounded-ss-md px-3.5 py-2 text-[15px]" : "max-w-[85%] bg-surface-2 rounded-2xl rounded-se-md px-3.5 py-2 text-[15px]"}>
            <span className="block text-[12px] text-muted font-semibold mb-0.5">{t.speaker === "rep" ? "איש מכירות" : customerName}</span>
            {t.text}
          </p>
        </li>
      ))}
    </ol>
  );
}
