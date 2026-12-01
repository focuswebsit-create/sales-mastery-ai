import Link from "next/link";
import { ThemeToggle } from "./theme-toggle";

export function AuthFrame({ title, sub, children, footer }: { title: string; sub?: string; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <div className="min-h-dvh flex flex-col">
      <header className="flex items-center justify-between px-5 h-16">
        <Link href="/" className="font-semibold text-lg" style={{ fontFamily: "var(--font-display)" }}>Sales Mastery</Link>
        <ThemeToggle />
      </header>
      <main id="main" className="flex-1 grid place-items-center px-4 py-8">
        <div className="w-full max-w-[420px]">
          <h1 className="text-[28px] font-semibold">{title}</h1>
          {sub && <p className="text-muted mt-1">{sub}</p>}
          <div className="mt-6 bg-surface border border-line rounded-[var(--radius-panel)] shadow-panel p-6">{children}</div>
          {footer && <div className="mt-5 text-sm text-muted">{footer}</div>}
        </div>
      </main>
    </div>
  );
}
