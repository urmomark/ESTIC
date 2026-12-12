import { listCategories } from "@/lib/articles";
import { AdminNav } from "@/components/admin-nav";
import { Flash, type SP } from "@/components/ui";
import { categoryAction, deleteCategoryAction } from "@/app/actions/admin";

export default async function Categories({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const cats = await listCategories();
  return (
    <>
      <h1>Kategooriad</h1>
      <AdminNav active="/haldus/kategooriad" />
      <Flash sp={sp} />
      <table><thead><tr><th>Nimi</th><th>Slug</th><th>Artikleid</th><th></th></tr></thead>
        <tbody>{cats.map((c) => (
          <tr key={c.slug}><td>{c.name}</td><td>{c.slug}</td><td>{c.count}</td>
            <td><form action={deleteCategoryAction}><input type="hidden" name="slug" value={c.slug} /><button type="submit" className="secondary small">Kustuta</button></form></td></tr>))}
        </tbody></table>
      <form action={categoryAction} className="card">
        <h2 className="small">Lisa või muuda kategooriat</h2>
        <label htmlFor="cn">Nimi</label><input id="cn" name="name" type="text" required />
        <label htmlFor="cs">Slug (muutmiseks olemasolev)</label><input id="cs" name="slug" type="text" />
        <label htmlFor="cd">Kirjeldus</label><input id="cd" name="description" type="text" />
        <label htmlFor="co">Järjekord</label><input id="co" name="sort_order" type="number" defaultValue={0} />
        <p><button type="submit">Salvesta</button></p>
      </form>
    </>
  );
}
