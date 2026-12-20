import Board from "@/components/Board";
import { getUser } from "@/lib/auth";
import { getInvoices, getLots, getPaidToday } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function GmsPage() {
  const [user, invoices, lots, paidToday] = await Promise.all([getUser(), getInvoices("GMS"), getLots(), getPaidToday()]);
  return <Board module="GMS" invoices={invoices} lots={lots} user={user!} paidToday={paidToday} />;
}
