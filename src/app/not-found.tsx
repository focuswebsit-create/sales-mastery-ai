import { LinkButton } from "@/components/ui";

export default function NotFound() {
  return (
    <main id="main" className="min-h-dvh grid place-items-center p-6 text-center">
      <div>
        <div className="num text-[64px] font-semibold text-primary leading-none">404</div>
        <h1 className="text-2xl font-semibold mt-3">העמוד לא נמצא</h1>
        <p className="text-muted mt-1">ייתכן שהקישור שגוי או שאין לכם הרשאה לצפות בו.</p>
        <LinkButton href="/dashboard" className="mt-6">חזרה ללוח הבקרה</LinkButton>
      </div>
    </main>
  );
}
