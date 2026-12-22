import crypto from "crypto";
import { cookies } from "next/headers";
import { DEPARTMENTS, type DeptKey } from "./constants";

export type SessionUser = {
  id: string;
  username: string;
  fullName: string;
  department: DeptKey;
};

const COOKIE_NAME = "ft_session";

function getSecret() {
  return process.env.SESSION_SECRET || process.env.DATABASE_URL || "factotrack-v3-signing-key";
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, key] = storedHash.split(":");
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, "hex");
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function signSession(user: SessionUser): string {
  const payload = Buffer.from(JSON.stringify(user)).toString("base64url");
  const sig = crypto.createHmac("sha256", getSecret()).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string): SessionUser | null {
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = crypto.createHmac("sha256", getSecret()).update(payload).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const u = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (u?.id && u?.username && u?.fullName && u?.department in DEPARTMENTS) return u;
  } catch {}
  return null;
}

export async function setSessionCookie(user: SessionUser) {
  (await cookies()).set(COOKIE_NAME, signSession(user), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
}

export async function clearSessionCookie() {
  (await cookies()).delete(COOKIE_NAME);
}

export async function getUser(): Promise<SessionUser | null> {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

export async function requireUser(): Promise<SessionUser> {
  const u = await getUser();
  if (!u) throw new Error("Session expirée. Veuillez vous reconnecter.");
  return u;
}

/** Isolation stricte par département (Controlling a accès 360° ; Dispatch rattaché au Controlling a accès à Dispatch + suivi flux) */
export function canViewDepartment(user: SessionUser, dept: DeptKey): boolean {
  if (user.department === "CONTROLLING") return true;
  return user.department === dept;
}

export function canActOnInvoice(user: SessionUser, invoiceDept: string): boolean {
  if (user.department === "CONTROLLING") return true;
  if (user.department === "DISPATCH" && invoiceDept === "DISPATCH") return true;
  return user.department === invoiceDept;
}
