"use client";
import { useActionState } from "react";
import { login, register, acceptInvite } from "@/app/actions/auth";
import { Button, FormError, Input, Label, Select } from "./ui";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, undefined);
  return (
    <form action={action} className="space-y-4">
      <div>
        <Label htmlFor="email">אימייל</Label>
        <Input id="email" name="email" type="email" autoComplete="email" required dir="ltr" className="text-start" />
      </div>
      <div>
        <Label htmlFor="password">סיסמה</Label>
        <Input id="password" name="password" type="password" autoComplete="current-password" required dir="ltr" />
      </div>
      <FormError msg={state?.error} />
      <Button type="submit" size="lg" className="w-full" disabled={pending}>{pending ? "מתחבר…" : "התחברות"}</Button>
    </form>
  );
}

export function RegisterForm() {
  const [state, action, pending] = useActionState(register, undefined);
  return (
    <form action={action} className="space-y-4">
      <div>
        <Label htmlFor="company">שם החברה</Label>
        <Input id="company" name="company" required maxLength={80} />
      </div>
      <div>
        <Label htmlFor="industry">ענף</Label>
        <Select id="industry" name="industry" defaultValue="auto">
          <option value="auto">רכב</option>
          <option value="realestate">נדל״ן</option>
          <option value="insurance">ביטוח ופיננסים</option>
          <option value="services">שירותים</option>
          <option value="b2b">B2B</option>
          <option value="phone">מכירות טלפוניות</option>
          <option value="retail">מכירות פרונטליות</option>
          <option value="general">אחר</option>
        </Select>
      </div>
      <div>
        <Label htmlFor="name">השם שלך</Label>
        <Input id="name" name="name" required autoComplete="name" />
      </div>
      <div>
        <Label htmlFor="email">אימייל</Label>
        <Input id="email" name="email" type="email" required autoComplete="email" dir="ltr" />
      </div>
      <div>
        <Label htmlFor="password" hint="לפחות 8 תווים">סיסמה</Label>
        <Input id="password" name="password" type="password" required minLength={8} autoComplete="new-password" dir="ltr" />
      </div>
      <FormError msg={state?.error} />
      <Button type="submit" size="lg" className="w-full" disabled={pending}>{pending ? "יוצר חשבון…" : "יצירת חשבון חברה"}</Button>
    </form>
  );
}

export function InviteForm({ token, email }: { token: string; email: string }) {
  const [state, action, pending] = useActionState(acceptInvite, undefined);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      <div>
        <Label>אימייל</Label>
        <Input value={email} disabled dir="ltr" />
      </div>
      <div>
        <Label htmlFor="name">שם מלא</Label>
        <Input id="name" name="name" required />
      </div>
      <div>
        <Label htmlFor="password" hint="לפחות 8 תווים">בחירת סיסמה</Label>
        <Input id="password" name="password" type="password" required minLength={8} dir="ltr" />
      </div>
      <FormError msg={state?.error} />
      <Button type="submit" size="lg" className="w-full" disabled={pending}>{pending ? "מצטרף…" : "הצטרפות לצוות"}</Button>
    </form>
  );
}
