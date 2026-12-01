"use client";
import { useActionState, useState } from "react";
import { Copy, Check } from "lucide-react";
import {
  inviteUser, assignTraining, createQuiz, createQuestion, createContent, updateCompany, createGoal, type AdminState,
} from "@/app/actions/admin";
import { Button, FormError, Input, Label, Select, Textarea, cn } from "./ui";

function Ok({ state }: { state: AdminState }) {
  if (!state?.ok) return null;
  return <p role="status" className="text-sm text-sig-high-ink font-semibold mt-2">{state.ok}</p>;
}

export function InviteForm({ teams, canInviteManagers }: { teams: { id: string; name: string }[]; canInviteManagers: boolean }) {
  const [state, action, pending] = useActionState(inviteUser, undefined);
  const [copied, setCopied] = useState(false);
  const full = state?.link ? (typeof window !== "undefined" ? window.location.origin : "") + state.link : "";
  return (
    <form action={action} className="space-y-3">
      <div>
        <Label htmlFor="inv-email">אימייל</Label>
        <Input id="inv-email" name="email" type="email" required dir="ltr" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label htmlFor="inv-role">תפקיד</Label>
          <Select id="inv-role" name="role" defaultValue="sales_rep">
            <option value="sales_rep">איש מכירות</option>
            {canInviteManagers && <option value="sales_manager">מנהל מכירות</option>}
            {canInviteManagers && <option value="company_admin">מנהל חברה</option>}
          </Select>
        </div>
        <div>
          <Label htmlFor="inv-team">צוות</Label>
          <Select id="inv-team" name="team_id" defaultValue="">
            <option value="">ללא</option>
            {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </Select>
        </div>
      </div>
      <FormError msg={state?.error} />
      <Ok state={state} />
      {full && (
        <div className="flex gap-2">
          <Input readOnly value={full} dir="ltr" className="text-[13px]" aria-label="קישור הזמנה" onFocus={(e) => e.currentTarget.select()} />
          <Button type="button" variant="secondary" onClick={() => { navigator.clipboard?.writeText(full); setCopied(true); setTimeout(() => setCopied(false), 1500); }} aria-label="העתקת הקישור">
            {copied ? <Check size={16} /> : <Copy size={16} />}
          </Button>
        </div>
      )}
      <Button type="submit" disabled={pending} className="w-full">{pending ? "יוצר…" : "יצירת הזמנה"}</Button>
    </form>
  );
}

type Opt = { value: string; label: string };
export function AssignForm({
  users, quizzes, objections, scripts, personas, content,
}: { users: { id: string; name: string; team: string | null }[]; quizzes: Opt[]; objections: Opt[]; scripts: Opt[]; personas: Opt[]; content: Opt[] }) {
  const [state, action, pending] = useActionState(assignTraining, undefined);
  const [kind, setKind] = useState("simulation");
  const [ref, setRef] = useState("");
  const [diff, setDiff] = useState("2");
  const opts: Record<string, Opt[]> = { quiz: quizzes, objection: objections, script: scripts, simulation: personas, content };
  const list = opts[kind];
  const selected = list.find((o) => o.value === ref) ?? list[0];
  const refValue = kind === "simulation" ? `${selected?.value}:${diff}` : selected?.value;
  const title = kind === "simulation" ? `סימולציה: ${selected?.label} (דרגה ${diff})` : selected?.label ?? "";

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="ref" value={refValue ?? ""} />
      <input type="hidden" name="title" value={title} />
      <div className="grid grid-cols-1 sm:grid-cols-[160px_1fr] gap-3">
        <div>
          <Label htmlFor="as-kind">סוג</Label>
          <Select id="as-kind" name="kind" value={kind} onChange={(e) => { setKind(e.target.value); setRef(""); }}>
            <option value="simulation">סימולציה</option>
            <option value="quiz">מבחן</option>
            <option value="objection">התנגדות</option>
            <option value="script">תסריט</option>
            <option value="content">תוכן הדרכה</option>
          </Select>
        </div>
        <div>
          <Label htmlFor="as-ref">מה לתרגל</Label>
          <div className="flex gap-2">
            <Select id="as-ref" value={selected?.value ?? ""} onChange={(e) => setRef(e.target.value)} disabled={!list.length}>
              {list.length ? list.map((o) => <option key={o.value} value={o.value}>{o.label}</option>) : <option>אין פריטים</option>}
            </Select>
            {kind === "simulation" && (
              <Select aria-label="דרגת קושי" value={diff} onChange={(e) => setDiff(e.target.value)} className="w-24">
                {[1, 2, 3, 4, 5].map((d) => <option key={d} value={d}>דרגה {d}</option>)}
              </Select>
            )}
          </div>
        </div>
      </div>
      <fieldset>
        <legend className="text-sm font-semibold mb-1.5">עובדים</legend>
        <div className="max-h-44 overflow-y-auto border border-line rounded-[10px] divide-y divide-line">
          {users.map((u) => (
            <label key={u.id} className="flex items-center gap-2.5 px-3 py-2 text-[15px] hover:bg-surface-2 cursor-pointer">
              <input type="checkbox" name="users" value={u.id} className="w-4 h-4 accent-[var(--primary)]" />
              <span className="flex-1">{u.name}</span>
              {u.team && <span className="text-[13px] text-muted">{u.team}</span>}
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <Label htmlFor="as-due">תאריך יעד (לא חובה)</Label>
        <Input id="as-due" name="due_date" type="date" />
      </div>
      <FormError msg={state?.error} />
      <Ok state={state} />
      <Button type="submit" disabled={pending || !list.length} className="w-full">{pending ? "מקצה…" : "הקצאת אימון"}</Button>
    </form>
  );
}

export function QuizForm({ topics, customCount }: { topics: Opt[]; customCount: number }) {
  const [state, action, pending] = useActionState(createQuiz, undefined);
  return (
    <form action={action} className="space-y-3">
      <div><Label htmlFor="qz-title">שם המבחן</Label><Input id="qz-title" name="title" required maxLength={100} /></div>
      <div><Label htmlFor="qz-desc">תיאור</Label><Input id="qz-desc" name="description" maxLength={300} /></div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div><Label htmlFor="qz-count">מס׳ שאלות</Label><Input id="qz-count" name="count" type="number" min={3} max={60} defaultValue={10} /></div>
        <div><Label htmlFor="qz-pass">ציון מעבר</Label><Input id="qz-pass" name="pass_score" type="number" min={1} max={100} defaultValue={75} /></div>
        <div><Label htmlFor="qz-time">דקות (0 = ללא)</Label><Input id="qz-time" name="time_limit_min" type="number" min={0} max={180} defaultValue={0} /></div>
      </div>
      <fieldset>
        <legend className="text-sm font-semibold mb-1.5">נושאים (בלי בחירה = הכל)</legend>
        <div className="flex flex-wrap gap-1.5">
          {topics.map((t) => (
            <label key={t.value} className="cursor-pointer">
              <input type="checkbox" name="topics" value={t.value} className="peer sr-only" />
              <span className="inline-block h-8 px-3 leading-8 rounded-full border border-line text-sm peer-checked:bg-primary peer-checked:text-primary-ink peer-checked:border-primary peer-focus-visible:ring-2 peer-focus-visible:ring-primary">{t.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {customCount > 0 && (
        <label className="flex items-center gap-2 text-[15px]"><input type="checkbox" name="include_custom" className="w-4 h-4 accent-[var(--primary)]" />לכלול {customCount} שאלות של החברה</label>
      )}
      <FormError msg={state?.error} />
      <Ok state={state} />
      <Button type="submit" disabled={pending} className="w-full">{pending ? "יוצר…" : "יצירת מבחן"}</Button>
    </form>
  );
}

export function QuestionForm({ topics }: { topics: Opt[] }) {
  const [state, action, pending] = useActionState(createQuestion, undefined);
  const [type, setType] = useState<"mcq" | "open">("mcq");
  return (
    <form action={action} className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <Label htmlFor="cq-type">סוג</Label>
          <Select id="cq-type" name="type" value={type} onChange={(e) => setType(e.target.value as "mcq" | "open")}>
            <option value="mcq">אמריקאית</option><option value="open">פתוחה</option>
          </Select>
        </div>
        <div>
          <Label htmlFor="cq-topic">נושא</Label>
          <Select id="cq-topic" name="topic">{topics.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}</Select>
        </div>
        <div>
          <Label htmlFor="cq-diff">קושי</Label>
          <Select id="cq-diff" name="difficulty" defaultValue="2">{[1, 2, 3, 4, 5].map((d) => <option key={d} value={d}>{d}</option>)}</Select>
        </div>
      </div>
      <div><Label htmlFor="cq-prompt">השאלה</Label><Textarea id="cq-prompt" name="prompt" rows={2} required maxLength={500} /></div>
      {type === "mcq" ? (
        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold mb-1">אפשרויות (סמנו את הנכונה)</legend>
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex items-center gap-2">
              <input type="radio" name="correct" value={i} defaultChecked={i === 0} aria-label={`אפשרות ${i + 1} נכונה`} className="w-4 h-4 accent-[var(--primary)]" />
              <Input name={`option${i}`} placeholder={`אפשרות ${i + 1}`} aria-label={`אפשרות ${i + 1}`} maxLength={300} required={i < 2} />
            </div>
          ))}
        </fieldset>
      ) : (
        <div>
          <Label htmlFor="cq-rubric" hint="שורה לכל נקודה. אפשר להוסיף מילות מפתח אחרי |, מופרדות בפסיק. למשל: שאלת בירור|למה,מה,איך">נקודות מפתח לבדיקה</Label>
          <Textarea id="cq-rubric" name="rubric" rows={3} />
        </div>
      )}
      <div><Label htmlFor="cq-exp">הסבר לתשובה</Label><Textarea id="cq-exp" name="explanation" rows={2} required maxLength={800} /></div>
      <FormError msg={state?.error} />
      <Ok state={state} />
      <Button type="submit" disabled={pending} className="w-full">{pending ? "שומר…" : "הוספת שאלה"}</Button>
    </form>
  );
}

export function ContentForm() {
  const [state, action, pending] = useActionState(createContent, undefined);
  return (
    <form action={action} className="space-y-3">
      <div><Label htmlFor="ct-title">כותרת</Label><Input id="ct-title" name="title" required maxLength={120} /></div>
      <div><Label htmlFor="ct-body">תוכן</Label><Textarea id="ct-body" name="body" rows={6} required maxLength={20000} placeholder="נוהל, שיטת עבודה, מידע על מוצר…" /></div>
      <FormError msg={state?.error} />
      <Ok state={state} />
      <Button type="submit" disabled={pending} className="w-full">{pending ? "שומר…" : "שמירת תוכן"}</Button>
    </form>
  );
}

export function CompanyForm({ org, readOnly }: { org: { name: string; industry: string; products: string; customer_types: string; sales_process: string }; readOnly: boolean }) {
  const [state, action, pending] = useActionState(updateCompany, undefined);
  return (
    <form action={action} className="space-y-4">
      <fieldset disabled={readOnly} className={cn("space-y-4", readOnly && "opacity-70")}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div><Label htmlFor="co-name">שם החברה</Label><Input id="co-name" name="name" defaultValue={org.name} required maxLength={80} /></div>
          <div>
            <Label htmlFor="co-ind">ענף</Label>
            <Select id="co-ind" name="industry" defaultValue={org.industry}>
              <option value="auto">רכב</option><option value="realestate">נדל״ן</option><option value="insurance">ביטוח ופיננסים</option>
              <option value="services">שירותים</option><option value="b2b">B2B</option><option value="phone">מכירות טלפוניות</option>
              <option value="retail">מכירות פרונטליות</option><option value="general">אחר</option>
            </Select>
          </div>
        </div>
        <div><Label htmlFor="co-prod" hint="מופרדים בפסיק. המוצר הראשון ישמש כברירת מחדל בסימולטור">מוצרים ושירותים</Label><Textarea id="co-prod" name="products" rows={2} defaultValue={org.products} maxLength={2000} /></div>
        <div><Label htmlFor="co-cust">סוגי לקוחות</Label><Textarea id="co-cust" name="customer_types" rows={2} defaultValue={org.customer_types} maxLength={2000} /></div>
        <div><Label htmlFor="co-proc">תהליך המכירה</Label><Textarea id="co-proc" name="sales_process" rows={2} defaultValue={org.sales_process} maxLength={2000} /></div>
      </fieldset>
      <FormError msg={state?.error} />
      <Ok state={state} />
      {!readOnly && <Button type="submit" disabled={pending}>{pending ? "שומר…" : "שמירת הגדרות"}</Button>}
    </form>
  );
}

export function GoalForm() {
  const [state, action, pending] = useActionState(createGoal, undefined);
  return (
    <form action={action} className="space-y-3">
      <div><Label htmlFor="gl-title">שם היעד</Label><Input id="gl-title" name="title" required maxLength={120} /></div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <Label htmlFor="gl-metric">מדד</Label>
          <Select id="gl-metric" name="metric"><option value="avg_sim_score">ממוצע סימולציות</option><option value="quiz_pass_rate">% מעבר מבחנים</option><option value="sessions_per_week">סימולציות לעובד בשבוע</option></Select>
        </div>
        <div><Label htmlFor="gl-target">יעד</Label><Input id="gl-target" name="target" type="number" min={1} max={1000} required defaultValue={75} /></div>
        <div><Label htmlFor="gl-due">עד</Label><Input id="gl-due" name="due_date" type="date" /></div>
      </div>
      <FormError msg={state?.error} />
      <Ok state={state} />
      <Button type="submit" disabled={pending} className="w-full">{pending ? "שומר…" : "הוספת יעד"}</Button>
    </form>
  );
}

export function CopyLink({ path }: { path: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button type="button" variant="ghost" size="sm" onClick={() => { navigator.clipboard?.writeText(window.location.origin + path); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>
      {copied ? <Check size={14} /> : <Copy size={14} />}{copied ? "הועתק" : "העתקת קישור"}
    </Button>
  );
}
