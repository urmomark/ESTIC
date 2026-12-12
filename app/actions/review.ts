"use server";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { purgeArticle, restoreVersion, reviewProposal, setArticleIndexStatus } from "@/lib/articles";
import { errorMessage, fail, ok, str } from "@/lib/forms";

export async function reviewAction(fd: FormData) {
  const id = str(fd, "proposalId");
  const user = await requireUser("toimetaja", `/haldus/ettepanekud/${id}`);
  const decision = str(fd, "otsus") as "kinnita" | "lykka" | "tapsusta";
  if (!["kinnita", "lykka", "tapsusta"].includes(decision)) fail(`/haldus/ettepanekud/${id}`, "Tundmatu otsus.");
  if (decision === "kinnita" && str(fd, "flagCheck") === "nouab" && str(fd, "kinnitan") !== "jah")
    fail(`/haldus/ettepanekud/${id}`, "Kinnita, et kontrollisid tundliku sisu märke.");
  try {
    await reviewProposal(user.id, id, decision, str(fd, "note").slice(0, 2000));
  } catch (e) {
    fail(`/haldus/ettepanekud/${id}`, errorMessage(e));
  }
  ok("/haldus/ettepanekud", decision === "kinnita" ? "Ettepanek kinnitati ja avaldati." : "Otsus salvestatud.");
}

export async function restoreAction(fd: FormData) {
  const slug = str(fd, "slug");
  const user = await requireUser("toimetaja", `/artikkel/${slug}/ajalugu`);
  let v = 0;
  try {
    v = await restoreVersion(user.id, str(fd, "articleId"), Number(str(fd, "version")));
  } catch (e) {
    fail(`/artikkel/${slug}/ajalugu`, errorMessage(e));
  }
  ok(`/artikkel/${slug}/ajalugu`, `Versioon taastati (uus versioon v${v}).`);
}

export async function indexStatusAction(fd: FormData) {
  const user = await requireUser("toimetaja", "/haldus/artiklid");
  const status = str(fd, "status") as "indexed" | "hidden" | "removed";
  if (!["indexed", "hidden", "removed"].includes(status)) fail("/haldus/artiklid", "Tundmatu olek.");
  await setArticleIndexStatus(user.id, str(fd, "articleId"), status, str(fd, "note").slice(0, 500));
  ok("/haldus/artiklid", "Artikli nähtavus muudetud.");
}

export async function purgeAction(fd: FormData) {
  const user = await requireUser("admin", "/haldus/artiklid");
  if (str(fd, "kinnitus") !== "KUSTUTA") fail("/haldus/artiklid", 'Lõplikuks kustutamiseks kirjuta kinnitusväljale "KUSTUTA".');
  const reason = str(fd, "reason");
  if (reason.length < 5) fail("/haldus/artiklid", "Lisa kustutamise põhjus.");
  try {
    await purgeArticle(user.id, str(fd, "articleId"), reason.slice(0, 500));
  } catch (e) {
    fail("/haldus/artiklid", errorMessage(e));
  }
  redirect("/haldus/artiklid?teade=" + encodeURIComponent("Artikkel ja selle versioonid kustutati jäädavalt."));
}
