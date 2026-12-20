import ControlTower from "@/components/ControlTower";
import { getUser } from "@/lib/auth";
import { getImportReports, getInvoices, getPaidToday, getRules } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function ControllingPage() {
  const [user, invoices, rules, reports, paidToday] = await Promise.all([getUser(), getInvoices(), getRules(), getImportReports(8), getPaidToday()]);
  return <ControlTower user={user!} invoices={invoices} rules={Object.values(rules)} reports={reports} paidToday={paidToday} />;
}
