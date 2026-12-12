# ESTIC – juhised AI-abilisele

- UI ja tekstid eesti keeles. Kujundus: Eesti lipu värvid (sinine #0072ce, must, valge).
- Next.js 16: enne koodi kirjutamist loe `node_modules/next/dist/docs` (nt `proxy.ts` asendab middleware'i, `params`/`searchParams` on Promise'id).
- Andmebaas: ainult parameetritega päringud (`lib/db.ts`), skeemimuudatused uue failina `db/migrations/`.
- Iga serveritoiming kontrollib õigusi `requireUser()` kaudu; halduri tegevused logitakse `audit()` abil (ilma kontaktide/IP-deta).
- Ära lisa: süüdimõistetute/kahtlustatavate nimekirju, VPN-i tuvastust, geoblokeeringut, reklaami-/analüütikapiksleid, sisselogimise taga kraapimist.
