import Link from "next/link";
import { notFound } from "next/navigation";
import { getArticle, getArticleCategories, getCitations, listCategories } from "@/lib/articles";
import { requireUser } from "@/lib/auth";
import { citationsToText } from "@/lib/validation";
import { ArticleFields } from "@/components/article-form";
import { Flash, type SP } from "@/components/ui";
import { proposeAction } from "@/app/actions/proposals";

export const metadata = { title: "Paku parandust", robots: { index: false } };

export default async function EditPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: SP }) {
  const { slug } = await params;
  const sp = await searchParams;
  await requireUser("kasutaja", `/artikkel/${slug}/muuda`);
  const a = await getArticle(slug);
  if (!a || a.index_status === "removed") notFound();
  const [cites, cats, allCats] = await Promise.all([getCitations(a.id), getArticleCategories(a.id), listCategories()]);
  return (
    <>
      <p className="small"><Link href={`/artikkel/${slug}`}>← {a.title}</Link></p>
      <h1>Paku parandust: {a.title}</h1>
      <p className="muted">Sinu ettepanek ei ilmu kohe. Toimetaja vaatab selle üle ning kinnitab, lükkab tagasi või palub täpsustust.</p>
      <Flash sp={sp} />
      <form action={proposeAction}>
        <input type="hidden" name="slug" value={slug} />
        <ArticleFields
          categories={allCats}
          d={{ title: a.title, intro: a.intro, content: a.content, citations: citationsToText(cites), categoryIds: cats.map((c) => c.id) }}
        />
        <p><button type="submit">Saada ettepanek</button></p>
      </form>
    </>
  );
}
