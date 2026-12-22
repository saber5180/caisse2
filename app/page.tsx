import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { DEPARTMENTS } from "@/lib/constants";

export default async function Home() {
  const u = await getUser();
  redirect(u ? DEPARTMENTS[u.department].home : "/login");
}
