"use client";
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, BarChart, Bar, Cell,
  RadarChart, PolarGrid, PolarAngleAxis, Radar, ReferenceLine,
} from "recharts";

const axis = { stroke: "var(--muted)", fontSize: 12, tickLine: false, axisLine: false } as const;
const tip = {
  contentStyle: { background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 10, color: "var(--ink)", direction: "rtl" as const },
  labelStyle: { color: "var(--muted)" },
};
const sig = (v: number) => (v >= 75 ? "var(--sig-high)" : v >= 50 ? "var(--sig-mid)" : "var(--sig-low)");

export function TrendChart({ data, height = 220 }: { data: { date: string; score: number }[]; height?: number }) {
  return (
    <div style={{ height }} dir="ltr">
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <CartesianGrid stroke="var(--line)" vertical={false} />
          <XAxis dataKey="date" {...axis} />
          <YAxis domain={[0, 100]} {...axis} ticks={[0, 50, 75, 100]} />
          <ReferenceLine y={75} stroke="var(--sig-high)" strokeDasharray="4 4" strokeOpacity={0.5} />
          <Tooltip {...tip} formatter={(v) => [v, "ציון"]} />
          <Line type="monotone" dataKey="score" stroke="var(--primary)" strokeWidth={2.5} dot={{ r: 3.5, fill: "var(--primary)" }} activeDot={{ r: 5 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function TrustCurve({ data, height = 160 }: { data: number[]; height?: number }) {
  const rows = data.map((v, i) => ({ turn: i, trust: v }));
  return (
    <div style={{ height }} dir="ltr">
      <ResponsiveContainer>
        <LineChart data={rows} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <defs>
            <linearGradient id="trustGrad" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor="var(--sig-low)" />
              <stop offset="50%" stopColor="var(--sig-mid)" />
              <stop offset="100%" stopColor="var(--sig-high)" />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="var(--line)" vertical={false} />
          <XAxis dataKey="turn" {...axis} />
          <YAxis domain={[0, 100]} {...axis} ticks={[0, 50, 100]} />
          <Tooltip {...tip} formatter={(v) => [v, "אמון"]} labelFormatter={(l) => `תור ${l}`} />
          <Line type="monotone" dataKey="trust" stroke="url(#trustGrad)" strokeWidth={3} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CategoryBars({ data, height = 260 }: { data: { label: string; value: number }[]; height?: number }) {
  return (
    <div style={{ height }} dir="ltr">
      <ResponsiveContainer>
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 8, left: 8, bottom: 0 }}>
          <CartesianGrid stroke="var(--line)" horizontal={false} />
          <XAxis type="number" domain={[0, 100]} {...axis} />
          <YAxis type="category" dataKey="label" orientation="right" width={112} {...axis} tick={{ fill: "var(--ink)", fontSize: 13 }} />
          <Tooltip {...tip} formatter={(v) => [v, "ממוצע"]} cursor={{ fill: "var(--surface-2)" }} />
          <Bar dataKey="value" radius={[6, 6, 6, 6]} barSize={14}>
            {data.map((d, i) => <Cell key={i} fill={sig(d.value)} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function SkillRadar({ data, height = 280 }: { data: { label: string; value: number }[]; height?: number }) {
  return (
    <div style={{ height }}>
      <ResponsiveContainer>
        <RadarChart data={data} outerRadius="72%">
          <PolarGrid stroke="var(--line)" />
          <PolarAngleAxis dataKey="label" tick={{ fill: "var(--muted)", fontSize: 12 }} />
          <Radar dataKey="value" stroke="var(--primary)" fill="var(--primary)" fillOpacity={0.18} strokeWidth={2} />
          <Tooltip {...tip} />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}
