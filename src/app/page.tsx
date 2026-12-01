import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { LinkButton, ScoreDial } from "@/components/ui";
import { ThemeToggle } from "@/components/theme-toggle";

export default async function Home() {
  const s = await getSession();
  if (s) redirect(s.role === "super_admin" && !s.orgId ? "/super" : "/dashboard");

  return (
    <div className="min-h-dvh flex flex-col">
      <header className="flex items-center justify-between px-5 sm:px-10 h-16">
        <span className="font-semibold text-lg" style={{ fontFamily: "var(--font-display)" }}>Sales Mastery</span>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <LinkButton href="/login" variant="ghost" size="sm">התחברות</LinkButton>
          <LinkButton href="/register" size="sm">פתיחת חשבון</LinkButton>
        </div>
      </header>

      <main id="main" className="flex-1 grid lg:grid-cols-[1.05fr_1fr] gap-10 items-center px-5 sm:px-10 py-10 max-w-[1200px] mx-auto w-full">
        <div>
          <h1 className="text-[40px] sm:text-[54px] font-semibold leading-[1.08] tracking-tight max-w-[14ch]">
            כל שיחה מכינה אתכם לשיחה הבאה
          </h1>
          <p className="text-lg text-muted mt-5 max-w-[52ch]">
            אנשי המכירות שלכם מתרגלים מול לקוחות וירטואליים שמגיבים, מתנגדים ולא מסכימים סתם.
            אחרי כל שיחה הם רואים מה עבד, מה לא, ואיך לנסח טוב יותר.
          </p>
          <div className="flex flex-wrap gap-3 mt-8">
            <LinkButton href="/register" size="lg">פתיחת חשבון לחברה</LinkButton>
            <LinkButton href="/login" size="lg" variant="secondary">כניסה לחשבון הדגמה</LinkButton>
          </div>
          <ul className="mt-10 grid sm:grid-cols-2 gap-x-8 gap-y-3 text-[15px] max-w-[560px]">
            <li><b>סימולטור לקוחות</b><span className="text-muted"> · 10 סוגי לקוח, 5 דרגות קושי</span></li>
            <li><b>מרכז התנגדויות</b><span className="text-muted"> · 100 התנגדויות עם מענה ותרגול</span></li>
            <li><b>מבחנים</b><span className="text-muted"> · 150 שאלות, תרחישים ומבחני זמן</span></li>
            <li><b>ממשק מנהלים</b><span className="text-muted"> · הקצאות, דוחות וחולשות צוות</span></li>
          </ul>
        </div>

        {/* Illustration of the product's core loop */}
        <figure className="bg-surface border border-line rounded-[22px] shadow-panel p-5 sm:p-6" aria-label="המחשה של שיחת אימון">
          <div className="flex items-center justify-between text-sm text-muted mb-4">
            <span>לקוח סקפטי · דרגה 3 · רכב</span>
            <span className="text-[12px] px-2 py-0.5 rounded-full bg-surface-2">המחשה</span>
          </div>
          <div className="space-y-2.5 text-[15px]">
            <Bubble who="customer">ראיתי את המודעה שלכם. נשמע לי טוב מדי כדי להיות אמיתי.</Bubble>
            <Bubble who="rep">הגיוני שתחשוד, שומעים הרבה הבטחות. מה הכי חשוב לך לבדוק לפני שאתה בכלל שוקל?</Bubble>
            <Bubble who="customer">שלא יפתיעו אותי במחיר הסופי, כמו בפעם הקודמת.</Bubble>
          </div>
          <TrustBar />
          <div className="mt-5 pt-5 border-t border-line flex items-center gap-5">
            <ScoreDial score={78} size={104} />
            <div className="text-[14px] space-y-1.5">
              <p><b>מה עבד:</b> הכרת בחשד ושאלת שאלה פתוחה.</p>
              <p><b>לשיחה הבאה:</b> ברר מי עוד מחליט לפני שאתה מציג מחיר.</p>
            </div>
          </div>
        </figure>
      </main>
      <footer className="px-5 sm:px-10 py-6 text-sm text-muted">
        <Link href="/login" className="underline underline-offset-4">התחברות</Link>
      </footer>
    </div>
  );
}

function Bubble({ who, children }: { who: "rep" | "customer"; children: React.ReactNode }) {
  return (
    <div className={who === "rep" ? "flex justify-start" : "flex justify-end"}>
      <p className={who === "rep"
        ? "max-w-[85%] bg-primary text-primary-ink rounded-2xl rounded-ss-md px-3.5 py-2"
        : "max-w-[85%] bg-surface-2 rounded-2xl rounded-se-md px-3.5 py-2"}>
        {children}
      </p>
    </div>
  );
}

function TrustBar() {
  return (
    <div className="mt-5">
      <div className="flex justify-between text-[13px] text-muted mb-1.5"><span>אמון הלקוח</span><span className="num">25 ← 47</span></div>
      <div className="h-2 rounded-full overflow-hidden bg-surface-2 relative">
        <div className="absolute inset-y-0 start-0 w-[47%] rounded-full" style={{ background: "linear-gradient(90deg, var(--sig-low), var(--sig-mid))" }} />
      </div>
    </div>
  );
}
