import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createHash, randomBytes } from "node:crypto";
import { hash, verify } from "@node-rs/argon2";
import { one, q } from "./db";

export type Role = "kasutaja" | "toimetaja" | "admin";
export type SessionUser = { id: string; display_name: string; role: Role; status: string };

const COOKIE = "estic_sess";
const SESSION_DAYS = 14;
const ROLE_RANK: Record<Role, number> = { kasutaja: 0, toimetaja: 1, admin: 2 };

export function hashPassword(pw: string) {
  // argon2id vaikeparameetritega (OWASP soovitustega kooskõlas)
  return hash(pw);
}
export function verifyPassword(hashStr: string, pw: string) {
  return verify(hashStr, pw).catch(() => false);
}

function tokenHash(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function createSession(userId: string | number) {
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + SESSION_DAYS * 864e5);
  await q(`INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1,$2,$3)`, [tokenHash(token), userId, expires]);
  await q(`UPDATE users SET last_login_at = now() WHERE id = $1`, [userId]);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.COOKIE_SECURE === "true",
    path: "/",
    expires,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await q(`DELETE FROM sessions WHERE token_hash = $1`, [tokenHash(token)]);
  jar.delete(COOKIE);
}

export async function currentUser(): Promise<SessionUser | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token || token.length > 100) return null;
  return one<SessionUser>(
    `SELECT u.id::text, u.display_name, u.role, u.status
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = $1 AND s.expires_at > now() AND u.status = 'aktiivne'`,
    [tokenHash(token)],
  );
}

export function hasRole(user: SessionUser | null, min: Role) {
  return !!user && ROLE_RANK[user.role] >= ROLE_RANK[min];
}

/** Kasuta igas serveritoimingus ja halduslehel – mitte ainult kasutajaliideses. */
export async function requireUser(min: Role = "kasutaja", next = "/"): Promise<SessionUser> {
  const user = await currentUser();
  if (!user) redirect(`/logi-sisse?tagasi=${encodeURIComponent(next)}`);
  if (!hasRole(user, min)) redirect("/?viga=" + encodeURIComponent("Sul pole selleks õigusi."));
  return user;
}
