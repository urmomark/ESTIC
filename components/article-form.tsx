import type { Category } from "@/lib/articles";

export type ArticleDefaults = { title: string; intro: string; content: string; citations: string; categoryIds: string[] };

/** Artikli väljad (kasutatakse ettepaneku, uue artikli ja ettepaneku täpsustamise vormis). */
export function ArticleFields({ d, categories, titleLocked = false }: { d: ArticleDefaults; categories: Category[]; titleLocked?: boolean }) {
  return (
    <>
      <label htmlFor="title">Pealkiri</label>
      <input id="title" name="title" type="text" required maxLength={150} defaultValue={d.title} readOnly={titleLocked} />
      <label htmlFor="intro">Sissejuhatus</label>
      <p className="hint" id="intro-hint">1–3 lauset, mis võtavad teema kokku. Kuvatakse ka otsingutulemustes.</p>
      <textarea id="intro" name="intro" required maxLength={1500} defaultValue={d.intro} aria-describedby="intro-hint" />
      <label htmlFor="content">Sisu</label>
      <p className="hint" id="content-hint">
        Markdown: <code>## Pealkiri</code>, <code>### Alapealkiri</code>, <code>- loetelu</code>, <code>**rasvane**</code>, <code>[link](https://…)</code>.
        Viita allikale kujul <code>[^1]</code>, kus number on viite järjekorranumber allolevas loendis. HTML-i ei lubata.
      </p>
      <textarea id="content" name="content" rows={18} maxLength={150000} defaultValue={d.content} aria-describedby="content-hint" />
      <label htmlFor="citations">Viited ja allikad</label>
      <p className="hint" id="cit-hint">Üks viide rea kohta: <code>Allika nimi | https://aadress | 2026-12-01</code> (aadress ja vaatamise kuupäev on valikulised).</p>
      <textarea id="citations" name="citations" rows={5} defaultValue={d.citations} aria-describedby="cit-hint" />
      <fieldset className="checks">
        <legend>Kategooriad</legend>
        {categories.map((c) => (
          <label key={c.id}><input type="checkbox" name="categoryIds" value={c.id} defaultChecked={d.categoryIds.includes(c.id)} /> {c.name}</label>
        ))}
      </fieldset>
      <label htmlFor="summary">Muudatuse kokkuvõte</label>
      <input id="summary" name="summary" type="text" required maxLength={300} placeholder="nt Lisasin ajaloo jaotise ja kaks allikat" />
      <label htmlFor="reason">Põhjendus toimetajale (valikuline)</label>
      <textarea id="reason" name="reason" rows={3} maxLength={2000} />
      <p className="notice small">
        Ära lisa isikukoode, isiklikke e-posti aadresse ja telefoninumbreid, koduseid aadresse, tervise- või süüteoandmeid ega
        alaealiste andmeid. Kirjuta ainult allikatega kontrollitavaid fakte. Vt <a href="/reeglid">toimetamisreegleid</a>.
      </p>
    </>
  );
}
