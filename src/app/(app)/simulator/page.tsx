import { requireUser, asUser, isManager } from "@/lib/auth";
import { PageHeader, LinkButton, DemoNotice } from "@/components/ui";
import { SimSetup } from "@/components/sim-setup";
import { PERSONAS, DEFAULT_PRODUCT } from "@/lib/sim/personas";
import { objectionById } from "@/content";
import { aiEnabled } from "@/lib/ai";

export const metadata = { title: "סימולטור מכירות" };

export default async function SimulatorPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const s = await requireUser();
  const sp = await searchParams;
  const [org] = await asUser(s, (q) => q<{ industry: string; products: string }>("select industry, products from organizations where id = $1", [s.orgId]));
  const obj = sp.objection ? objectionById(sp.objection) : undefined;
  const industry = sp.industry ?? org.industry;
  const firstProduct = org.products.split(/[,\n]/)[0]?.trim();
  return (
    <>
      <PageHeader
        title="סימולטור מכירות"
        sub="בחרו מול איזה לקוח מתרגלים. הלקוח מגיב לפי ההתנהלות שלכם, מעלה התנגדויות ולא מסכים אוטומטית."
        action={<LinkButton href="/simulator/history" variant="secondary">היסטוריה</LinkButton>}
      />
      {!aiEnabled() && (
        <div className="mb-5">
          <DemoNotice>
            <b>מצב הדגמה.</b> הלקוח מגיב לפי כללים שמזהים שאלות פתוחות, אמפתיה, ערך, לחץ וניסיונות סגירה, ולא מבין ניסוחים חופשיים כמו מודל שפה.
            {isManager(s.role) && <> כדי לחבר את Claude צריך להגדיר <code dir="ltr">ANTHROPIC_API_KEY</code> בסביבת השרת.</>}
          </DemoNotice>
        </div>
      )}
      <SimSetup
        personas={PERSONAS.map((p) => ({ id: p.id, label: p.label, short: p.short, description: p.description, trust: p.initialTrust }))}
        defaults={{
          persona: sp.persona ?? "skeptic",
          difficulty: Number(sp.difficulty ?? 2),
          industry,
          product: firstProduct || DEFAULT_PRODUCT[industry] || "",
          objection: obj ? { id: obj.id, text: obj.text } : null,
        }}
        productDefaults={DEFAULT_PRODUCT}
      />
    </>
  );
}
