import { notFound, redirect } from "next/navigation";
import DepartmentWorkspace from "@/components/DepartmentWorkspace";
import { canViewDepartment, getUser } from "@/lib/auth";
import { DEPARTMENTS, SLUG_TO_DEPT } from "@/lib/constants";
import { getInvoices, getStatements } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function DepartmentPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const dept = SLUG_TO_DEPT[slug];
  if (!dept) notFound();

  const user = await getUser();
  if (!user) redirect("/login");

  // Isolation stricte : un opérateur d'un autre département est redirigé vers son propre tableau de bord
  if (!canViewDepartment(user, dept)) {
    redirect(DEPARTMENTS[user.department].home);
  }

  const [invoices, statements] = await Promise.all([
    getInvoices({ department: dept }),
    dept === "PAYMENT_PREP" || dept === "POSTING" ? getStatements() : Promise.resolve([]),
  ]);

  return <DepartmentWorkspace dept={dept} invoices={invoices} statements={statements} user={user} />;
}

