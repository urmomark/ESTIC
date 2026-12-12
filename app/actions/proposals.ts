"use server";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { createProposal, updateProposalByAuthor, type ProposalData } from "@/lib/articles";
import { errorMessage, fail, str } from "@/lib/forms";
import { limitOrThrow } from "@/lib/request";
import { articleInput, parseCitations } from "@/lib/validation";

function readProposal(fd: FormData): ProposalData {
  const base = articleInput.parse({
    title: str(fd, "title"), intro: str(fd, "intro"), content: String(fd.get("content") ?? ""),
    summary: str(fd, "summary"), reason: str(fd, "reason"),
    categoryIds: fd.getAll("categoryIds").map(String),
  });
  return { ...base, citations: parseCitations(String(fd.get("citations") ?? "")) };
}

export async function proposeAction(fd: FormData) {
  const slug = str(fd, "slug") || null;
  const back = slug ? `/artikkel/${slug}/muuda` : "/uus-artikkel";
  const user = await requireUser("kasutaja", back);
  try {
    await limitOrThrow("proposal", 20, 60 * 60_000);
    await createProposal(user.id, slug, readProposal(fd));
  } catch (e) {
    fail(back, errorMessage(e));
  }
  redirect("/minu?teade=" + encodeURIComponent("Aitäh! Ettepanek saadeti toimetajale ülevaatamiseks."));
}

export async function resubmitAction(fd: FormData) {
  const id = str(fd, "proposalId");
  const back = `/minu/ettepanek/${id}`;
  const user = await requireUser("kasutaja", back);
  try {
    await updateProposalByAuthor(user.id, id, readProposal(fd));
  } catch (e) {
    fail(back, errorMessage(e));
  }
  redirect("/minu?teade=" + encodeURIComponent("Ettepanek uuendati ja saadeti uuesti ülevaatusele."));
}
