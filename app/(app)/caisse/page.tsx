import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { DEPARTMENTS } from "@/lib/constants";
import { getInvoices } from "@/lib/data";
import CaisseDesk from "@/components/CaisseDesk";

export const dynamic = "force-dynamic";

const ALLOWED_DEPTS = new Set(["CONTROLLING", "DISPATCH", "COLLECTION"]);

export default async function CaissePage() {
  const user = await getUser();
  if (!user) redirect("/login");
  if (!ALLOWED_DEPTS.has(user.department)) {
    redirect(DEPARTMENTS[user.department].home);
  }

  const invoices = await getInvoices();
  return <CaisseDesk invoices={invoices} user={user} />;
}
