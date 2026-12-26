import type { ReactNode } from "react";
import { AdminShell } from "@/components/admin/shell";
import { requireLocal } from "@/lib/local-only";

export const dynamic = "force-dynamic";

export default async function PanelLayout({ children }: { children: ReactNode }) {
  await requireLocal();
  return <AdminShell>{children}</AdminShell>;
}