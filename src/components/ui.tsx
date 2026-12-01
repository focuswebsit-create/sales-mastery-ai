import Link from "next/link";
import { clsx } from "clsx";
import type { ComponentProps, ReactNode } from "react";

export const cn = clsx;

type BtnVariant = "primary" | "secondary" | "ghost" | "danger" | "soft";
type BtnSize = "sm" | "md" | "lg";

const btnBase =
  "inline-flex items-center justify-center gap-2 font-semibold rounded-[var(--radius-control)] transition-colors disabled:opacity-50 disabled:pointer-events-none select-none whitespace-nowrap";
const btnVariant: Record<BtnVariant, string> = {
  primary: "bg-primary text-primary-ink hover:brightness-110 active:brightness-95",
  secondary: "bg-surface text-ink border border-line hover:bg-surface-2",
  ghost: "text-ink hover:bg-surface-2",
  danger: "bg-sig-low text-white hover:brightness-110",
  soft: "bg-primary-soft text-primary hover:brightness-105",
};
const btnSize: Record<BtnSize, string> = {
  sm: "h-8 px-3 text-sm",
  md: "h-10 px-4 text-[15px]",
  lg: "h-12 px-6 text-base",
};

export function Button({
  variant = "primary", size = "md", className, ...p
}: ComponentProps<"button"> & { variant?: BtnVariant; size?: BtnSize }) {
  return <button className={cn(btnBase, btnVariant[variant], btnSize[size], className)} {...p} />;
}

export function LinkButton({
  variant = "primary", size = "md", className, ...p
}: ComponentProps<typeof Link> & { variant?: BtnVariant; size?: BtnSize }) {
  return <Link className={cn(btnBase, btnVariant[variant], btnSize[size], className)} {...p} />;
}

export function Panel({ className, ...p }: ComponentProps<"section">) {
  return <section className={cn("bg-surface border border-line rounded-[var(--radius-panel)] shadow-panel", className)} {...p} />;
}

export function PanelHeader({ title, action, sub }: { title: ReactNode; action?: ReactNode; sub?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3">
      <div>
        <h2 className="text-[17px] font-semibold">{title}</h2>
        {sub && <p className="text-sm text-muted mt-0.5">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

export function PageHeader({ title, sub, action }: { title: string; sub?: ReactNode; action?: ReactNode }) {
  return (
    <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
      <div>
        <h1 className="text-[28px] sm:text-[32px] font-semibold">{title}</h1>
        {sub && <p className="text-muted mt-1 max-w-[65ch]">{sub}</p>}
      </div>
      {action && <div className="flex gap-2 flex-wrap">{action}</div>}
    </header>
  );
}

type Tone = "neutral" | "primary" | "low" | "mid" | "high";
const toneCls: Record<Tone, string> = {
  neutral: "bg-surface-2 text-muted",
  primary: "bg-primary-soft text-primary",
  low: "bg-sig-low-soft text-sig-low-ink",
  mid: "bg-sig-mid-soft text-sig-mid-ink",
  high: "bg-sig-high-soft text-sig-high-ink",
};
export function Badge({ tone = "neutral", className, ...p }: ComponentProps<"span"> & { tone?: Tone }) {
  return <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[13px] font-semibold", toneCls[tone], className)} {...p} />;
}

export const toneOf = (score: number): Tone => (score >= 75 ? "high" : score >= 50 ? "mid" : "low");
export const colorOf = (score: number) => (score >= 75 ? "var(--sig-high)" : score >= 50 ? "var(--sig-mid)" : "var(--sig-low)");
/** Text-safe (WCAG AA) variant of the signal color. */
export const inkOf = (score: number) => (score >= 75 ? "var(--sig-high-ink)" : score >= 50 ? "var(--sig-mid-ink)" : "var(--sig-low-ink)");

/** Isolates a numeric expression so it renders left-to-right inside Hebrew text. */
export function Num({ children, className }: { children: ReactNode; className?: string }) {
  return <bdi dir="ltr" className={cn("num", className)}>{children}</bdi>;
}

const field =
  "w-full rounded-[var(--radius-control)] border border-line bg-surface px-3 text-[15px] text-ink placeholder:text-muted/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25";

export function Input({ className, ...p }: ComponentProps<"input">) {
  return <input className={cn(field, "h-11", className)} {...p} />;
}
export function Textarea({ className, ...p }: ComponentProps<"textarea">) {
  return <textarea className={cn(field, "py-2.5 min-h-24 leading-relaxed", className)} {...p} />;
}
export function Select({ className, ...p }: ComponentProps<"select">) {
  return <select className={cn(field, "h-11 pe-3", className)} {...p} />;
}
export function Label({ className, children, hint, ...p }: ComponentProps<"label"> & { hint?: string }) {
  return (
    <label className={cn("block text-sm font-semibold mb-1.5", className)} {...p}>
      {children}
      {hint && <span className="block font-normal text-muted text-[13px]">{hint}</span>}
    </label>
  );
}

export function Progress({ value, tone, className, label }: { value: number; tone?: Tone; className?: string; label?: string }) {
  const v = Math.max(0, Math.min(100, value));
  const bar = tone ? { low: "bg-sig-low", mid: "bg-sig-mid", high: "bg-sig-high", primary: "bg-primary", neutral: "bg-muted" }[tone] : "bg-primary";
  return (
    <div className={cn("h-2 rounded-full bg-surface-2 overflow-hidden", className)} role="progressbar" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <div className={cn("h-full rounded-full transition-[width] duration-500", bar)} style={{ width: `${v}%` }} />
    </div>
  );
}

/** The score dial — the product's signature element. */
export function ScoreDial({ score, size = 132, label = "ציון", stroke = 10 }: { score: number; size?: number; label?: string; stroke?: number }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const arc = 0.75; // 270° dial
  const v = Math.max(0, Math.min(100, score));
  return (
    <div className="relative inline-grid place-items-center" style={{ width: size, height: size }} role="img" aria-label={`${label}: ${v} מתוך 100`}>
      <svg width={size} height={size} style={{ transform: "rotate(135deg)" }} aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-2)" strokeWidth={stroke}
          strokeDasharray={`${c * arc} ${c}`} strokeLinecap="round" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={colorOf(v)} strokeWidth={stroke}
          strokeDasharray={`${c * arc * (v / 100)} ${c}`} strokeLinecap="round" style={{ transition: "stroke-dasharray .8s cubic-bezier(.2,.7,.2,1)" }} />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <div className="num font-semibold leading-none text-ink" style={{ fontSize: size * 0.3 }}>{v}</div>
          <div className="text-muted text-[13px] mt-1">{label}</div>
        </div>
      </div>
    </div>
  );
}

export function Empty({ icon, title, body, action }: { icon?: ReactNode; title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="text-center py-12 px-6">
      {icon && <div className="mx-auto mb-3 w-12 h-12 grid place-items-center rounded-full bg-primary-soft text-primary">{icon}</div>}
      <h3 className="font-semibold text-lg">{title}</h3>
      {body && <p className="text-muted mt-1 max-w-[46ch] mx-auto">{body}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function DemoNotice({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-[var(--radius-control)] border border-dashed border-sig-mid/60 bg-sig-mid-soft text-ink px-3 py-2 text-sm">
      {children}
    </div>
  );
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div>
      <div className="text-sm text-muted">{label}</div>
      <div className="num text-2xl font-semibold mt-0.5">{value}</div>
      {hint && <div className="text-[13px] text-muted mt-0.5">{hint}</div>}
    </div>
  );
}

export function FormError({ msg }: { msg?: string | null }) {
  if (!msg) return null;
  return <p role="alert" className="text-sm text-sig-low-ink font-semibold mt-2">{msg}</p>;
}
