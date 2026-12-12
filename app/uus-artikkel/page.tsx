import { listCategories } from "@/lib/articles";
import { requireUser } from "@/lib/auth";
import { ArticleFields } from "@/components/article-form";
import { Flash, type SP } from "@/components/ui";
import { proposeAction } from "@/app/actions/proposals";

export const metadata = { title: "Paku uut artiklit", robots: { index: false } };

export default async function NewArticle({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  await requireUser("kasutaja", "/uus-artikkel");
  const cats = await listCategories();
  return (
    <>
      <h1>Paku uut artiklit</h1>
      <p className="muted">Uus artikkel avaldatakse pärast toimetaja ülevaatust. Iga olulise väite juurde lisa allikas.</p>
      <Flash sp={sp} />
      <form action={proposeAction}>
        <ArticleFields categories={cats} d={{ title: "", intro: "", content: "## Ülevaade\n\n", citations: "", categoryIds: [] }} />
        <p><button type="submit">Saada ülevaatusele</button></p>
      </form>
    </>
  );
}
