import { AppShell } from "@/components/layout/app-shell";
import { requireWorkspacePageAccess } from "@/lib/server/auth";

export default async function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const auth = await requireWorkspacePageAccess();
  return <AppShell auth={auth}>{children}</AppShell>;
}
