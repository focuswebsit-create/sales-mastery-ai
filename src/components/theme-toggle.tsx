"use client";
import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";

export function ThemeToggle({ className }: { className?: string }) {
  const [dark, setDark] = useState(false);
  useEffect(() => setDark(document.documentElement.classList.contains("dark")), []);
  function toggle() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try { localStorage.setItem("smai-theme", next ? "dark" : "light"); } catch {}
  }
  return (
    <button onClick={toggle} className={className ?? "w-9 h-9 grid place-items-center rounded-[10px] hover:bg-surface-2 text-muted"}
      aria-label={dark ? "מעבר למצב בהיר" : "מעבר למצב כהה"} title={dark ? "מצב בהיר" : "מצב כהה"}>
      {dark ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}
