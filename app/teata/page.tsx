import { Flash, first, type SP } from "@/components/ui";
import { reportAction } from "@/app/actions/report";

export const metadata = { title: "Teata probleemist või taotle eemaldamist" };

export default async function Report({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const tuup = first(sp.tuup) || (first(sp.artikkel) ? "artikkel" : "muu");
  return (
    <>
      <h1>Teata probleemist või taotle eemaldamist</h1>
      <p>Kasuta seda vormi, kui artiklis, otsingutulemuses või ettevõtte andmetes on viga, vandalism, autoriõiguse rikkumine või isikuandmed, mida ei tohiks avaldada. Teavitus jõuab ainult haldajateni.</p>
      <Flash sp={sp} />
      <form action={reportAction}>
        <input type="hidden" name="artikkel" value={first(sp.artikkel)} />
        <input type="hidden" name="tuup" value={tuup} />
        <div className="sr-only" aria-hidden="true"><label htmlFor="website">Ära täida</label><input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" /></div>
        <label htmlFor="url">Lehe aadress</label>
        <input id="url" name="url" type="text" defaultValue={first(sp.url) || (first(sp.artikkel) ? `/artikkel/${first(sp.artikkel)}` : "")} maxLength={2000} />
        <label htmlFor="reason">Põhjus</label>
        <select id="reason" name="reason" required defaultValue="">
          <option value="" disabled>Vali…</option>
          <option value="ebatäpsus">Ebatäpne või vale info</option>
          <option value="privaatsus">Isikuandmed / privaatsus</option>
          <option value="autoriõigus">Autoriõigus</option>
          <option value="vandalism">Vandalism</option>
          <option value="muu">Muu</option>
        </select>
        <label htmlFor="details">Kirjeldus</label>
        <textarea id="details" name="details" required minLength={10} maxLength={5000} />
        <label htmlFor="contact">Sinu e-post vastuse saamiseks (valikuline, ei avaldata)</label>
        <input id="contact" name="contact" type="email" maxLength={200} />
        <p className="hint">Kontakt-e-post kustutatakse pärast taotluse lahendamist.</p>
        <p><button type="submit">Saada teavitus</button></p>
      </form>
    </>
  );
}
