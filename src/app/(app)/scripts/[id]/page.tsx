import { notFound } from "next/navigation";
import { requireUser, asUser, isManager } from "@/lib/auth";
import { scriptById, SCRIPT_TYPE_LABEL } from "@/content";
import type { CallScript } from "@/content/types";
import { INDUSTRY_LABEL } from "@/lib/sim/personas";
import { PageHeader, Button, LinkButton } from "@/components/ui";
import { ScriptPlayer } from "@/components/script-player";
import { deleteScript } from "@/app/actions/scripts";

export const metadata = { title: "תסריט שיחה" };

export default async function ScriptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await requireUser();
  let script: (CallScript & { source?: string }) | undefined;
  let customId: string | null = null;
  let createdBy: string | null = null;
  if (id.startsWith("c-")) {
    customId = id.slice(2);
    if (!/^[0-9a-f-]{36}$/i.test(customId)) notFound();
    const row = (await asUser(s, (q) => q<{ data: CallScript; created_by: string }>("select data, created_by from custom_scripts where id = $1", [customId])))[0];
    script = row?.data;
    createdBy = row?.created_by ?? null;
  } else script = scriptById(id);
  if (!script) notFound();
  const canDelete = customId && (isManager(s.role) || createdBy === s.userId);

  return (
    <>
      <PageHeader
        title={script.title}
        sub={`${SCRIPT_TYPE_LABEL[script.type]} · ${INDUSTRY_LABEL[script.industry] ?? script.industry}${script.source === "template" ? " · נוצר מתבנית (ללא AI)" : script.source === "claude" ? " · נוצר ב-AI" : ""}`}
        action={<>
          <LinkButton href="/scripts" variant="secondary">לכל התסריטים</LinkButton>
          {canDelete && (
            <form action={deleteScript}><input type="hidden" name="id" value={customId!} /><Button variant="ghost" type="submit">מחיקה</Button></form>
          )}
        </>}
      />
      <p className="text-muted -mt-3 mb-5 max-w-[70ch]">{script.description} <b className="text-ink">המטרה:</b> {script.goal}</p>
      <ScriptPlayer script={script} scriptId={id} />
    </>
  );
}
