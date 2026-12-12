"use server";
import { redirect } from "next/navigation";
import { createSession, destroySession, hashPassword, verifyPassword } from "@/lib/auth";
import { one } from "@/lib/db";
import { errorMessage, fail, str, UserError } from "@/lib/forms";
import { limitOrThrow } from "@/lib/request";
import { registerInput } from "@/lib/validation";
import { audit } from "@/lib/audit";

function safeNext(n: string) {
  return n.startsWith("/") && !n.startsWith("//") ? n : "/";
}

// Võltsräsi ajastusrünnete vältimiseks, kui kasutajat ei leita
const DUMMY = "$argon2id$v=19$m=19456,t=2,p=1$c29tZXNhbHRzb21lc2FsdA$GpZ3sK/oH9p7VIiV56G/64Zo/8GaUw434IimaPqxwCo";

export async function loginAction(fd: FormData) {
  const next = safeNext(str(fd, "tagasi"));
  try {
    await limitOrThrow("login", 10, 15 * 60_000);
    const email = str(fd, "email").toLowerCase();
    const pw = String(fd.get("password") ?? "");
    const u = await one<{ id: string; password_hash: string; status: string }>(
      `SELECT id::text, password_hash, status FROM users WHERE email=$1`, [email]);
    const okPw = await verifyPassword(u?.password_hash ?? DUMMY, pw);
    if (!u || !okPw || u.status !== "aktiivne") throw new UserError("Vale e-post või parool.");
    await createSession(u.id);
  } catch (e) {
    fail(`/logi-sisse?tagasi=${encodeURIComponent(next)}`, errorMessage(e));
  }
  redirect(next);
}

export async function registerAction(fd: FormData) {
  try {
    if (process.env.REGISTRATION_OPEN === "false") throw new UserError("Registreerumine on hetkel suletud.");
    await limitOrThrow("register", 5, 60 * 60_000);
    if (str(fd, "noustun") !== "jah") throw new UserError("Nõustu toimetamisreeglite ja privaatsusteabega.");
    const data = registerInput.parse({ email: str(fd, "email"), displayName: str(fd, "displayName"), password: String(fd.get("password") ?? "") });
    const exists = await one(`SELECT 1 FROM users WHERE email=$1 OR lower(display_name)=lower($2)`, [data.email, data.displayName]);
    if (exists) throw new UserError("Selle e-posti või kasutajanimega konto on juba olemas.");
    const u = await one<{ id: string }>(
      `INSERT INTO users (email, display_name, password_hash) VALUES ($1,$2,$3) RETURNING id::text`,
      [data.email, data.displayName, await hashPassword(data.password)]);
    await audit(u!.id, "kasutaja.registreerus", "kasutaja", u!.id);
    await createSession(u!.id);
  } catch (e) {
    fail("/registreeru", errorMessage(e));
  }
  redirect("/minu?teade=" + encodeURIComponent("Konto loodud. Tere tulemast!"));
}

export async function logoutAction() {
  await destroySession();
  redirect("/");
}
