import { notFound, redirect } from "next/navigation";
import DepartmentWorkspace from "@/components/DepartmentWorkspace";
import FilingWorkspace, { type FilingView } from "@/components/FilingWorkspace";
import { canViewDepartment, getUser } from "@/lib/auth";
import { DEPARTMENTS, SLUG_TO_DEPT } from "@/lib/constants";
import { getFilingWorkspaceData, getInvoices, getStatements } from "@/lib/data";

export const dynamic = "force-dynamic";

const VALID_FILING_VIEWS = new Set<FilingView>(["gms", "tk", "archive-gms", "archive-tk"]);

export default async function DepartmentPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ view?: string }>;
}) {
  const { slug } = await params;
  const dept = SLUG_TO_DEPT[slug];
  if (!dept) notFound();

  const user = await getUser();
  if (!user) redirect("/login");

  // Isolation stricte : un opérateur d'un autre département est redirigé vers son propre tableau de bord
  if (!canViewDepartment(user, dept)) {
    redirect(DEPARTMENTS[user.department].home);
  }

  if (dept === "FILING") {
    const sp = await searchParams;
    const rawView = (sp.view || "gms") as FilingView;
    const view: FilingView = VALID_FILING_VIEWS.has(rawView) ? rawView : "gms";
    const data = await getFilingWorkspaceData();
    return <FilingWorkspace view={view} data={data} user={user} />;
  }

  const [invoices, statements] = await Promise.all([
    getInvoices({ department: dept }),
    dept === "PAYMENT_PREP" || dept === "POSTING" ? getStatements() : Promise.resolve([]),
  ]);

  return <DepartmentWorkspace dept={dept} invoices={invoices} statements={statements} user={user} />;
}

