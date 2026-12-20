import { cookies } from "next/headers";
import { SERVICES, type ServiceKey } from "./constants";

export type SessionUser = { name: string; service: ServiceKey };

export async function getUser(): Promise<SessionUser | null> {
  const c = (await cookies()).get("session")?.value;
  if (!c) return null;
  try {
    const u = JSON.parse(Buffer.from(c, "base64").toString("utf8"));
    if (u?.name && u.service in SERVICES) return u;
  } catch {}
  return null;
}

export async function requireUser(): Promise<SessionUser> {
  const u = await getUser();
  if (!u) throw new Error("Session expirée, reconnectez-vous.");
  return u;
}
