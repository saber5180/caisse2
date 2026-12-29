import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { getFilingSidebarCounts } from "@/lib/data";
import AppShell from "@/components/AppShell";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser();
  if (!user) redirect("/login");
  const filingCounts =
    user.department === "FILING" || user.department === "CONTROLLING"
      ? await getFilingSidebarCounts()
      : undefined;
  return <AppShell user={user} filingCounts={filingCounts}>{children}</AppShell>;
}
