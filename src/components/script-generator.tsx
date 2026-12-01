"use client";
import { useActionState } from "react";
import { generateScript } from "@/app/actions/scripts";
import { Button, FormError, Input, Label, Select } from "./ui";

export function ScriptGenerator({ defaultIndustry, types }: { defaultIndustry: string; types: Record<string, string> }) {
  const [state, action, pending] = useActionState(generateScript, undefined);
  return (
    <form action={action} className="space-y-4 mt-4">
      <div>
        <Label htmlFor="type">סוג השיחה</Label>
        <Select id="type" name="type" defaultValue="inbound_lead">
          {Object.entries(types).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
      </div>
      <div>
        <Label htmlFor="g-industry">ענף</Label>
        <Select id="g-industry" name="industry" defaultValue={defaultIndustry}>
          <option value="auto">רכב</option><option value="realestate">נדל״ן</option><option value="insurance">ביטוח ופיננסים</option>
          <option value="services">שירותים</option><option value="b2b">B2B</option><option value="phone">מכירות טלפוניות</option>
          <option value="retail">מכירות פרונטליות</option><option value="general">כללי</option>
        </Select>
      </div>
      <div>
        <Label htmlFor="product">מוצר או שירות</Label>
        <Input id="product" name="product" required maxLength={200} placeholder="למשל: רכב חשמלי משפחתי" />
      </div>
      <div>
        <Label htmlFor="audience">קהל יעד (לא חובה)</Label>
        <Input id="audience" name="audience" maxLength={200} placeholder="למשל: משפחות צעירות" />
      </div>
      <FormError msg={state?.error} />
      <Button type="submit" className="w-full" disabled={pending}>{pending ? "יוצר תסריט…" : "יצירת תסריט"}</Button>
    </form>
  );
}
