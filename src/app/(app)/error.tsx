"use client";
import { Button, Panel } from "@/components/ui";

export default function AppError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <Panel className="p-8 text-center max-w-lg mx-auto mt-10">
      <h1 className="text-xl font-semibold">הפעולה לא הושלמה</h1>
      <p className="text-muted mt-2">אירעה שגיאה בטעינת העמוד. הנתונים שלכם שמורים. נסו שוב, ואם זה חוזר, רעננו את הדף.</p>
      <Button className="mt-5" onClick={reset}>ניסיון נוסף</Button>
    </Panel>
  );
}
