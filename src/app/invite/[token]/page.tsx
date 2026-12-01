import { AuthFrame } from "@/components/auth-frame";
import { InviteForm } from "@/components/auth-forms";
import { sys } from "@/lib/db";
import { LinkButton } from "@/components/ui";

export const metadata = { title: "הצטרפות לצוות" };

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const inv = (await sys<{ email: string; org_name: string }>(
    `select i.email, o.name as org_name from invitations i join organizations o on o.id = i.org_id
     where i.token = $1 and i.accepted_at is null and i.expires_at > now()`, [token],
  ))[0];
  if (!inv) {
    return (
      <AuthFrame title="ההזמנה לא בתוקף" sub="ייתכן שפג תוקפה או שכבר נוצלה. בקשו מהמנהל לשלוח הזמנה חדשה.">
        <LinkButton href="/login" className="w-full">מעבר להתחברות</LinkButton>
      </AuthFrame>
    );
  }
  return (
    <AuthFrame title={`הצטרפות ל${inv.org_name}`} sub="נשאר רק לבחור שם וסיסמה.">
      <InviteForm token={token} email={inv.email} />
    </AuthFrame>
  );
}
