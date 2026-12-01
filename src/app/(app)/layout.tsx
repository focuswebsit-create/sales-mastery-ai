import { Shell } from "@/components/shell";
import { requireUser, ROLE_LABEL, isManager, asUser } from "@/lib/auth";
import { logout } from "@/app/actions/auth";
import { aiEnabled } from "@/lib/ai";
import { levelOf } from "@/lib/game";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const s = await requireUser();
  const [info] = await asUser(s, (q) =>
    q<{ org_name: string; xp: number }>(
      "select o.name as org_name, u.xp from users u join organizations o on o.id = u.org_id where u.id = $1", [s.userId],
    ),
  );
  return (
    <Shell
      user={{ name: s.name, roleLabel: ROLE_LABEL[s.role], level: levelOf(info?.xp ?? 0).level }}
      orgName={info?.org_name ?? ""}
      manager={isManager(s.role)}
      aiOn={aiEnabled()}
      logout={logout}
    >
      {children}
    </Shell>
  );
}
