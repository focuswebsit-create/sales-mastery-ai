"use client";
import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { FileAudio, FileText } from "lucide-react";
import { analyzeTranscript } from "@/app/actions/analysis";
import { Button, FormError, Input, Label, Textarea, cn } from "./ui";

const SAMPLE = `איש מכירות: היי, מדבר אורי מהסוכנות, זה זמן טוב לשתי דקות?
לקוח: כן, אבל אני ממהר.
איש מכירות: יש לנו מבצע רק היום על הקרוסאובר, אתן לך הנחה מיוחדת.
לקוח: זה נשמע יקר לי.
איש מכירות: אין מה לחשוב, לא תמצא מחיר כזה.
לקוח: אני צריך לחשוב על זה.
איש מכירות: מבין. מה הכי חשוב לך ברכב הבא?
לקוח: בטיחות, יש לי שני ילדים.
איש מכירות: מעולה, אז בוא נקבע נסיעת מבחן ביום חמישי.`;

export function AnalysisForm({ sttOn }: { sttOn: boolean }) {
  const [tab, setTab] = useState<"text" | "audio">("text");
  const [state, action, pending] = useActionState(analyzeTranscript, undefined);
  const [audioErr, setAudioErr] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [text, setText] = useState("");
  const router = useRouter();

  async function uploadAudio(fd: FormData) {
    setAudioErr(null);
    setUploading(true);
    try {
      const r = await fetch("/api/analysis/audio", { method: "POST", body: fd });
      const j = await r.json();
      if (!r.ok) setAudioErr(j.error ?? "ההעלאה נכשלה");
      else router.push(`/analysis/${j.id}`);
    } catch { setAudioErr("ההעלאה נכשלה. בדקו את החיבור ונסו שוב."); }
    finally { setUploading(false); }
  }

  return (
    <div>
      <div role="tablist" aria-label="מקור השיחה" className="grid grid-cols-2 gap-1 p-1 bg-surface-2 rounded-[12px] max-w-sm">
        <button role="tab" aria-selected={tab === "text"} onClick={() => setTab("text")}
          className={cn("h-9 rounded-[9px] text-sm font-semibold flex items-center justify-center gap-1.5", tab === "text" ? "bg-surface shadow-panel" : "text-muted")}>
          <FileText size={16} />תמלול טקסט
        </button>
        <button role="tab" aria-selected={tab === "audio"} onClick={() => setTab("audio")}
          className={cn("h-9 rounded-[9px] text-sm font-semibold flex items-center justify-center gap-1.5", tab === "audio" ? "bg-surface shadow-panel" : "text-muted")}>
          <FileAudio size={16} />קובץ אודיו
        </button>
      </div>

      {tab === "text" ? (
        <form action={action} className="space-y-4 mt-5">
          <div>
            <Label htmlFor="title">שם השיחה</Label>
            <Input id="title" name="title" required maxLength={120} placeholder="למשל: שיחה עם ליד מהאתר" />
          </div>
          <div>
            <div className="flex justify-between items-end">
              <Label htmlFor="transcript" hint="סמנו כל שורה ב״איש מכירות:״ או ב״לקוח:״ כדי שהניתוח יפריד בין הדוברים">תמלול</Label>
              <button type="button" className="text-sm text-primary font-semibold mb-1.5" onClick={() => setText(SAMPLE)}>הדבקת דוגמה</button>
            </div>
            <Textarea id="transcript" name="transcript" rows={12} required value={text} onChange={(e) => setText(e.target.value)} maxLength={40000} />
          </div>
          <Consent />
          <FormError msg={state?.error} />
          <Button type="submit" size="lg" disabled={pending}>{pending ? "מנתח…" : "ניתוח השיחה"}</Button>
        </form>
      ) : (
        <form action={uploadAudio} className="space-y-4 mt-5">
          {!sttOn && (
            <p className="text-sm bg-sig-mid-soft rounded-[10px] px-3 py-2">
              ספק תמלול לא מחובר במערכת. כדי להפעיל העלאת אודיו צריך להגדיר <code dir="ltr">STT_PROVIDER</code> ו-<code dir="ltr">STT_API_KEY</code>. בינתיים אפשר להדביק תמלול טקסט.
            </p>
          )}
          <div>
            <Label htmlFor="a-title">שם השיחה</Label>
            <Input id="a-title" name="title" maxLength={120} disabled={!sttOn} />
          </div>
          <div>
            <Label htmlFor="audio" hint="MP3, WAV, M4A, WEBM עד 25MB. הקובץ מעובד ולא נשמר.">קובץ</Label>
            <Input id="audio" name="audio" type="file" accept="audio/*" required disabled={!sttOn} className="pt-2" />
          </div>
          <Consent disabled={!sttOn} />
          <FormError msg={audioErr} />
          <Button type="submit" size="lg" disabled={!sttOn || uploading}>{uploading ? "מתמלל ומנתח…" : "העלאה וניתוח"}</Button>
        </form>
      )}
    </div>
  );
}

function Consent({ disabled }: { disabled?: boolean }) {
  return (
    <label className="flex gap-2.5 items-start text-[14px]">
      <input type="checkbox" name="consent" required disabled={disabled} className="mt-1 w-4 h-4 accent-[var(--primary)]" />
      <span>אני מאשר/ת שאני מורשה להעלות ולעבד את השיחה, ושהצדדים בה יודעים שהיא מוקלטת או מתומללת בהתאם לחוק ולמדיניות החברה.</span>
    </label>
  );
}
