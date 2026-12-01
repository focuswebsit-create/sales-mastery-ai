"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  LayoutDashboard, Sparkles, MessagesSquare, ShieldQuestion, ClipboardCheck, GitBranch, AudioLines,
  Route, Trophy, Users, BarChart3, BookOpen, Settings, Menu, X, LogOut,
} from "lucide-react";
import { ThemeToggle } from "./theme-toggle";
import { cn } from "./ui";

const MAIN = [
  { href: "/dashboard", label: "לוח בקרה", icon: LayoutDashboard },
  { href: "/coach", label: "המאמן שלי", icon: Sparkles },
  { href: "/simulator", label: "סימולטור", icon: MessagesSquare },
  { href: "/objections", label: "התנגדויות", icon: ShieldQuestion },
  { href: "/quizzes", label: "מבחנים", icon: ClipboardCheck },
  { href: "/scripts", label: "תסריטים", icon: GitBranch },
  { href: "/analysis", label: "ניתוח שיחות", icon: AudioLines },
  { href: "/tracks", label: "מסלולי התמחות", icon: Route },
  { href: "/achievements", label: "הישגים ודירוג", icon: Trophy },
];
const ADMIN = [
  { href: "/admin", label: "צוות ועובדים", icon: Users },
  { href: "/admin/reports", label: "דוחות ביצועים", icon: BarChart3 },
  { href: "/admin/content", label: "תוכן ומבחנים", icon: BookOpen },
  { href: "/admin/settings", label: "הגדרות חברה", icon: Settings },
];
const MOBILE = ["/dashboard", "/simulator", "/objections", "/quizzes"];

export function Shell({
  children, user, orgName, manager, aiOn, logout,
}: {
  children: React.ReactNode;
  user: { name: string; roleLabel: string; level: number };
  orgName: string;
  manager: boolean;
  aiOn: boolean;
  logout: () => Promise<void>;
}) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!open) return;
    opener.current = document.activeElement as HTMLElement;
    const el = dialogRef.current;
    el?.querySelector<HTMLElement>("button, a")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setOpen(false); return; }
      if (e.key !== "Tab" || !el) return;
      const items = Array.from(el.querySelectorAll<HTMLElement>("a, button, [tabindex]:not([tabindex='-1'])"));
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = ""; opener.current?.focus(); };
  }, [open]);
  const active = (href: string) => (href === "/admin" ? path === "/admin" : path === href || path.startsWith(href + "/"));

  const nav = (
    <nav aria-label="ניווט ראשי" className="flex flex-col gap-0.5">
      {MAIN.map((i) => (
        <NavItem key={i.href} {...i} active={active(i.href)} onClick={() => setOpen(false)} />
      ))}
      {manager && (
        <>
          <div className="mt-5 mb-1.5 px-3 text-[13px] font-semibold text-muted">ניהול</div>
          {ADMIN.map((i) => (
            <NavItem key={i.href} {...i} active={active(i.href)} onClick={() => setOpen(false)} />
          ))}
        </>
      )}
    </nav>
  );

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[264px_1fr]">
      {/* Sidebar (start side = right in RTL) */}
      <aside className="hidden lg:flex flex-col sticky top-0 h-dvh border-e border-line bg-surface px-3 py-4">
        <Brand />
        <div className="mt-5 flex-1 overflow-y-auto scrollbar-thin">{nav}</div>
        <UserBox user={user} orgName={orgName} aiOn={aiOn} logout={logout} />
      </aside>

      {/* Mobile top bar */}
      <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between h-14 px-4 bg-surface/90 backdrop-blur border-b border-line">
        <Brand compact />
        <div className="flex items-center gap-1">
          <ThemeToggle />
          <button className="w-9 h-9 grid place-items-center rounded-[10px] hover:bg-surface-2" onClick={() => setOpen(true)} aria-label="פתיחת תפריט" aria-expanded={open}>
            <Menu size={20} />
          </button>
        </div>
      </header>

      {open && (
        <div ref={dialogRef} className="lg:hidden fixed inset-0 z-40" role="dialog" aria-modal="true" aria-label="תפריט">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 start-0 w-[86%] max-w-xs bg-surface p-4 flex flex-col anim-rise">
            <div className="flex items-center justify-between">
              <Brand />
              <button className="w-9 h-9 grid place-items-center rounded-[10px] hover:bg-surface-2" onClick={() => setOpen(false)} aria-label="סגירת תפריט"><X size={20} /></button>
            </div>
            <div className="mt-4 flex-1 overflow-y-auto">{nav}</div>
            <UserBox user={user} orgName={orgName} aiOn={aiOn} logout={logout} />
          </div>
        </div>
      )}

      <main id="main" className="min-w-0 px-4 sm:px-6 lg:px-10 py-6 lg:py-8 pb-24 lg:pb-10 max-w-[1240px] w-full">
        {children}
      </main>

      {/* Mobile bottom nav */}
      <nav aria-label="ניווט מהיר" className="lg:hidden fixed bottom-0 inset-x-0 z-30 grid grid-cols-5 bg-surface/95 backdrop-blur border-t border-line pb-[env(safe-area-inset-bottom)]">
        {MAIN.filter((i) => MOBILE.includes(i.href)).map((i) => (
          <Link key={i.href} href={i.href} className={cn("flex flex-col items-center gap-0.5 py-2 text-[12px]", active(i.href) ? "text-primary font-semibold" : "text-muted")}
            aria-current={active(i.href) ? "page" : undefined}>
            <i.icon size={20} />
            {i.label}
          </Link>
        ))}
        <button onClick={() => setOpen(true)} className="flex flex-col items-center gap-0.5 py-2 text-[12px] text-muted">
          <Menu size={20} />
          עוד
        </button>
      </nav>
    </div>
  );
}

function NavItem({ href, label, icon: Icon, active, onClick }: { href: string; label: string; icon: typeof Users; active: boolean; onClick: () => void }) {
  return (
    <Link href={href} onClick={onClick} aria-current={active ? "page" : undefined}
      className={cn("flex items-center gap-3 h-10 px-3 rounded-[10px] text-[15px] transition-colors",
        active ? "bg-primary-soft text-primary font-semibold" : "text-ink/80 hover:bg-surface-2")}>
      <Icon size={18} strokeWidth={active ? 2.3 : 1.8} />
      {label}
    </Link>
  );
}

function Brand({ compact }: { compact?: boolean }) {
  return (
    <Link href="/dashboard" className="flex items-center gap-2.5 px-2">
      <svg aria-hidden width="32" height="32" viewBox="0 0 32 32" className="shrink-0">
        <rect width="32" height="32" rx="9" fill="var(--primary)" />
        <g fill="none" strokeWidth="3.2" strokeLinecap="round" transform="rotate(135 16 16)">
          <circle cx="16" cy="16" r="9" stroke="var(--sig-low)" strokeDasharray="12.5 100" />
          <circle cx="16" cy="16" r="9" stroke="var(--sig-mid)" strokeDasharray="0 15.5 12.5 100" />
          <circle cx="16" cy="16" r="9" stroke="var(--sig-high)" strokeDasharray="0 31 11.4 100" />
        </g>
      </svg>
      <span className={cn("font-display font-semibold tracking-tight", compact ? "text-base" : "text-[17px]")} style={{ fontFamily: "var(--font-display)" }}>
        Sales Mastery
      </span>
    </Link>
  );
}

function UserBox({ user, orgName, aiOn, logout }: { user: { name: string; roleLabel: string; level: number }; orgName: string; aiOn: boolean; logout: () => Promise<void> }) {
  return (
    <div className="mt-3 pt-3 border-t border-line">
      {!aiOn && (
        <div className="mx-2 mb-3 text-[12px] rounded-lg px-2.5 py-1.5 bg-sig-mid-soft text-sig-mid-ink">מצב הדגמה: לקוחות וירטואליים מבוססי כללים</div>
      )}
      <div className="flex items-center gap-2 px-2">
        <div className="w-9 h-9 rounded-full bg-primary-soft text-primary grid place-items-center font-semibold" aria-hidden>
          {user.name.slice(0, 1)}
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold truncate">{user.name}</div>
          <div className="text-[12px] text-muted truncate" title={`${user.roleLabel}, ${orgName}`}>{user.roleLabel}</div>
        </div>
        <div className="hidden lg:block"><ThemeToggle /></div>
        <form action={logout}>
          <button className="w-9 h-9 grid place-items-center rounded-[10px] hover:bg-surface-2 text-muted" aria-label="התנתקות" title="התנתקות">
            <LogOut size={18} />
          </button>
        </form>
      </div>
    </div>
  );
}
