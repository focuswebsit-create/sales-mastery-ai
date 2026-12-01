import Link from "next/link";
import { AuthFrame } from "@/components/auth-frame";
import { RegisterForm } from "@/components/auth-forms";

export const metadata = { title: "פתיחת חשבון" };

export default function RegisterPage() {
  return (
    <AuthFrame
      title="פתיחת חשבון לחברה"
      sub="אתם תהיו מנהלי החשבון ותוכלו להזמין את הצוות אחר כך."
      footer={<>כבר יש לכם חשבון? <Link className="text-primary font-semibold" href="/login">התחברות</Link></>}
    >
      <RegisterForm />
    </AuthFrame>
  );
}
