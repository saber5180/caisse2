import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getUser } from "@/lib/auth";
import Settings from "@/components/Settings";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await getUser();
  if (user?.service !== "CONTROLLING") redirect("/controlling");
  const [rules, modes] = await Promise.all([
    prisma.slaRule.findMany({ orderBy: [{ kind: "asc" }, { key: "asc" }] }),
    prisma.paymentMode.findMany({ orderBy: [{ module: "asc" }, { code: "asc" }] }),
  ]);
  return <Settings rules={rules} modes={modes} />;
}
