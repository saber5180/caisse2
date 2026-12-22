import { redirect } from "next/navigation";
import ControlTower from "@/components/ControlTower";
import { getUser } from "@/lib/auth";
import { DEPARTMENTS } from "@/lib/constants";
import { getImportReports, getInvoices, getRules } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function ControllingPage() {
  const user = await getUser();
  if (!user) redirect("/login");
  if (user.department !== "CONTROLLING") redirect(DEPARTMENTS[user.department].home);

  const [invoices, rules, reports] = await Promise.all([
    getInvoices(),
    getRules(),
    getImportReports(10),
  ]);
  return <ControlTower user={user} invoices={invoices} rules={Object.values(rules)} reports={reports} />;
}
