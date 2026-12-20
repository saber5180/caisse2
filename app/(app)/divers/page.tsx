import Board from "@/components/Board";
import { getUser } from "@/lib/auth";
import { getInvoices, getPaidToday } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function DiversPage() {
  const [user, invoices, paidToday] = await Promise.all([getUser(), getInvoices("DIVERS"), getPaidToday()]);
  return <Board module="DIVERS" invoices={invoices} lots={[]} user={user!} paidToday={paidToday} />;
}
