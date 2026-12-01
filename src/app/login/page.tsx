import Link from "next/link";
import { AuthFrame } from "@/components/auth-frame";
import { LoginForm } from "@/components/auth-forms";
import { DEMO_PASSWORD } from "@/lib/seed";

export const metadata = { title: "התחברות" };

export default function LoginPage() {
  const showDemo = process.env.SEED_DEMO !== "0";
  return (
    <AuthFrame
      title="התחברות"
      sub="ממשיכים מאיפה שהפסקתם."
      footer={<>אין לכם חשבון? <Link className="text-primary font-semibold" href="/register">פתיחת חשבון לחברה</Link></>}
    >
      <LoginForm />
      {showDemo && (
        <details className="mt-6 text-sm border-t border-line pt-4">
          <summary className="cursor-pointer font-semibold">חשבונות הדגמה (נתוני דוגמה)</summary>
          <p className="text-muted mt-2">הסיסמה לכל החשבונות: <code dir="ltr" className="bg-surface-2 px-1.5 rounded">{DEMO_PASSWORD}</code></p>
          <ul className="mt-2 space-y-1" dir="ltr">
            <li className="text-end">rep1@demo.co.il <span className="text-muted">— איש מכירות</span></li>
            <li className="text-end">manager@demo.co.il <span className="text-muted">— מנהל מכירות</span></li>
            <li className="text-end">admin@demo.co.il <span className="text-muted">— מנהל חברה</span></li>
          </ul>
        </details>
      )}
    </AuthFrame>
  );
}
