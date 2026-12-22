import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { DEPARTMENTS } from "@/lib/constants";
import LoginForm from "@/components/LoginForm";

export default async function LoginPage() {
  const user = await getUser();
  if (user) redirect(DEPARTMENTS[user.department].home);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F8FAFC] px-4 py-10">
      <LoginForm />
    </main>
  );
}
