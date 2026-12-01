"use client";
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, BarChart, Bar, Cell,
  RadarChart, PolarGrid, PolarAngleAxis, Radar, ReferenceLine,
} from "recharts";

import { useEffect, useState } from "react";

type Palette = Record<"primary" | "muted" | "line" | "ink" | "surface" | "surface2" | "low" | "mid" | "high", string>;
const FALLBACK: Palette = { primary: "#3434d1", muted: "#565c76", line: "#dfe2ee", ink: "#161a33", surface: "#ffffff", surface2: "#eceef6", low: "#d93f45", mid: "#c97a0a", high: "#0d8a7c" };

/** SVG presentation attributes don't resolve CSS variables reliably, so read concrete theme colors. */
function usePalette(): Palette {
  const [p, setP] = useState<Palette>(FALLBACK);
  useEffect(() => {
    const read = () => {
      const cs = getComputedStyle(document.documentElement);
      const v = (n: string, f: string) => cs.getPropertyValue(n).trim() || f;
      setP({ primary: v("--primary", FALLBACK.primary), muted: v("--muted", FALLBACK.muted), line: v("--line", FALLBACK.line), ink: v("--ink", FALLBACK.ink),
        surface: v("--surface", FALLBACK.surface), surface2: v("--surface-2", FALLBACK.surface2), low: v("--sig-low", FALLBACK.low), mid: v("--sig-mid", FALLBACK.mid), high: v("--sig-high", FALLBACK.high) });
    };
    read();
    const mo = new MutationObserver(read);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => mo.disconnect();
  }, []);
  return p;
}
const axisOf = (p: Palette) => ({ stroke: p.muted, fontSize: 12, tickLine: false, axisLine: false, tick: { fill: p.muted, fontSize: 12 } });
const tipOf = (p: Palette) => ({
  contentStyle: { background: p.surface, border: `1px solid ${p.line}`, borderRadius: 10, color: p.ink, direction: "rtl" as const },
  labelStyle: { color: p.muted },
});
const sigOf = (p: Palette, v: number) => (v >= 75 ? p.high : v >= 50 ? p.mid : p.low);

export function TrendChart({ data, height = 220 }: { data: { date: string; score: number }[]; height?: number }) {
  const p = usePalette(); const axis = axisOf(p); const tip = tipOf(p);
  return (
    <div style={{ height }} dir="ltr">
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 8, right: -18, left: 8, bottom: 0 }}>
          <CartesianGrid stroke={p.line} vertical={false} />
          <XAxis dataKey="date" {...axis} reversed />
          <YAxis domain={[0, 100]} {...axis} ticks={[0, 50, 75, 100]} orientation="right" />
          <ReferenceLine y={75} stroke={p.high} strokeDasharray="4 4" strokeOpacity={0.6} />
          <Tooltip {...tip} formatter={(v) => [v, "ציון"]} />
          <Line type="linear" dataKey="score" stroke={p.primary} strokeWidth={2.5} dot={{ r: 3.5, fill: p.primary, stroke: p.primary }} activeDot={{ r: 5 }} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function TrustCurve({ data, height = 160 }: { data: number[]; height?: number }) {
  const rows = data.map((v, i) => ({ turn: i, trust: v }));
  const p = usePalette(); const axis = axisOf(p); const tip = tipOf(p);
  return (
    <div style={{ height }} dir="ltr">
      <ResponsiveContainer>
        <LineChart data={rows} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          
          <CartesianGrid stroke={p.line} vertical={false} />
          <XAxis dataKey="turn" {...axis} />
          <YAxis domain={[0, 100]} {...axis} ticks={[0, 50, 100]} />
          <Tooltip {...tip} formatter={(v) => [v, "אמון"]} labelFormatter={(l) => `תור ${l}`} />
          <Line type="monotone" dataKey="trust" stroke={p.muted} strokeOpacity={0.5} strokeWidth={2} isAnimationActive={false}
            dot={(props: { cx?: number; cy?: number; payload?: { trust: number }; index?: number }) => (
              <circle key={props.index} cx={props.cx} cy={props.cy} r={4.5} fill={sigOf(p, props.payload?.trust ?? 0)} stroke={p.surface} strokeWidth={1.5} />
            )} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CategoryBars({ data, height = 260 }: { data: { label: string; value: number }[]; height?: number }) {
  const p = usePalette(); const axis = axisOf(p); const tip = tipOf(p);
  return (
    <div style={{ height }} dir="ltr">
      <ResponsiveContainer>
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 8, left: 8, bottom: 0 }}>
          <CartesianGrid stroke={p.line} horizontal={false} />
          <XAxis type="number" domain={[0, 100]} {...axis} reversed />
          <YAxis type="category" dataKey="label" orientation="right" width={112} {...axis} tick={{ fill: p.ink, fontSize: 13 }} />
          <Tooltip {...tip} formatter={(v) => [v, "ממוצע"]} cursor={{ fill: p.surface2 }} />
          <Bar dataKey="value" radius={[6, 6, 6, 6]} barSize={14} isAnimationActive={false}>
            {data.map((d, i) => <Cell key={i} fill={sigOf(p, d.value)} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function SkillRadar({ data, height = 280 }: { data: { label: string; value: number }[]; height?: number }) {
  const p = usePalette(); const tip = tipOf(p);
  return (
    <div style={{ height }}>
      <ResponsiveContainer>
        <RadarChart data={data} outerRadius="72%">
          <PolarGrid stroke={p.line} />
          <PolarAngleAxis dataKey="label" tick={{ fill: p.muted, fontSize: 12 }} />
          <Radar dataKey="value" stroke={p.primary} fill={p.primary} fillOpacity={0.18} strokeWidth={2} isAnimationActive={false} />
          <Tooltip {...tip} />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}
