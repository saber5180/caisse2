import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import Topbar from "@/components/Topbar";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser();
  if (!user) redirect("/login");
  return (
    <div className="min-h-screen">
      <Topbar user={user} />
      <main className="mx-auto max-w-[1600px] px-4 pb-16 pt-6 sm:px-6">{children}</main>
    </div>
  );
}
