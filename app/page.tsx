import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { SERVICES } from "@/lib/constants";

export default async function Home() {
  const u = await getUser();
  redirect(u ? SERVICES[u.service].home : "/login");
}
