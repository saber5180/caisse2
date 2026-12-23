import { redirect } from "next/navigation";
import Settings from "@/components/Settings";
import { getUser } from "@/lib/auth";
import { DEPARTMENTS } from "@/lib/constants";
import { getGmsCustomers, getRules, getUsersList } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await getUser();
  if (!user) redirect("/login");
  if (user.department !== "CONTROLLING") redirect(DEPARTMENTS[user.department].home);

  const [rules, gmsCustomers, users] = await Promise.all([
    getRules(),
    getGmsCustomers(),
    getUsersList(),
  ]);
  return <Settings rules={Object.values(rules)} gmsCustomers={gmsCustomers} users={users} currentUserId={user.id} />;
}
