# Õiguslik kontrollpunkt ja küsimused ülevaatuseks

See dokument ei ole õiguslik hinnang. Enne päris andmete kogumist ja avaldamist peab omanik need küsimused läbi käima koos Eesti andmekaitse- ja autoriõiguse spetsialistiga.

## Kontrollpunktid koodis

| Mida | Kuidas see on lukus | Kes avab |
|---|---|---|
| Päris veebi roomimine | `scripts/crawl.ts` keeldub, kui `.env` failis pole `CRAWL_LEGAL_CONFIRMED=jah` | Omanik pärast punktide 1–4 kontrolli |
| Ettevõtete import | Allikal peab olema **Haldus → Allikad** all olek „lubatud“ + „import lubatud“ + kirjeldatud õiguslik alus | Admin (omanik) |
| Juhatuse liikmete import | Lisaks `IMPORT_COMPANY_ROLES=jah` | Omanik pärast punkti 5 |
| Poodide hinnad | Pood peab olema olekus „lubatud“ koos alusega (leping, avaliku API tingimused) | Admin (omanik) |
| Uudisvood | Voog peab olema olekus „lubatud“ | Admin (omanik) |

## Küsimused spetsialistile

1. **Vastutav töötleja**: kes on ESTICu vastutav töötleja (eraisik või ettevõte)? Domeenid on registreeritud eraisiku nimele; äritegevuseks on soovitatav ettevõte.
2. **Veebiindeks**: kas avalike .ee lehtede indekseerimine ja lõikude kuvamine on lubatud (autoriõiguse seaduse erandid, teksti- ja andmekaeve erand, robots.txt kui loobumine)? Milline on eemaldustaotluste menetlemise kord ja tähtaeg?
3. **Isikuandmed veebiindeksis**: otsingumootor töötleb paratamatult isikuandmeid. Mis on õiguslik alus (õigustatud huvi?), kuidas tagada „õigus olla unustatud“ (eemaldustaotlus nime järgi), säilitustähtajad?
4. **Süüteoandmed**: ESTIC ei koosta süüdimõistetute ega kahtlustatavate nimekirju. Kas ja millistel tingimustel võib entsüklopeedia artikkel kajastada avalikku kohtulahendit avaliku elu tegelase kohta? (Vt AKI juhised ja karistusandmete kustumise kord.)
5. **Äriregistri avaandmed**: kas juhatuse liikmete nimede taasavaldamine otsingus on lubatud ja millise eesmärgi piires? Kuidas käsitleda kustutatud ettevõtteid ja ammu lõppenud rolle?
5a. **Osanikud ja tegelikud kasusaajad**: Äriregister avaldab neid avaandmetena, kuid EL-i kohtu 22.11.2022 otsus piiras kasusaajate andmete avalikku kättesaadavust. ESTFIRM ei impordi kasusaajaid; osanike nimede kuvamiseks on vaja õiguslikku hinnangut.
5b. **Maksuandmed**: EMTA avaldab tasutud maksud, käibe ja töötajate arvu avaandmetena. Maksuvõlgade kuvamise alus ja allikas (avalik päring, API leping) tuleb kinnitada.
6. **Toiduhinnad**: kas poodide veebilehtedel kuvatud hindu tohib koguda? (Vaikimisi EI – ainult lepingu või avaliku API alusel.) Kas hinnavõrdlus on reklaam (võrdleva reklaami nõuded)?
7. **Uudisvood**: kas RSS-i pealkirjade ja kokkuvõtete kuvamine koos lingiga on lubatud iga konkreetse väljaande tingimuste järgi?
8. **Ilmaandmed**: MET Norway CC BY 4.0 nõuab viidet (jaluses olemas). Riigi Ilmateenistuse andmete kasutamisel kontrollida Keskkonnaagentuuri avaandmete tingimusi.
9. **Kasutajakontod**: privaatsusteave, küpsiste teave (ainult hädavajalik sessiooniküpsis), kasutustingimused, entsüklopeedia sisu litsents (nt CC BY-SA 4.0).
10. **Teataja kontaktandmed**: säilitamine kuni lahendamiseni (kood kustutab lahendamisel) – kas see on piisav?
11. **Kohtualluvus ja järelevalve**: teenus allub Eesti ja EL-i õigusele (IKÜM, DSA). DSA kohased teavitus- ja eemaldusmehhanismid ning kontaktpunkt.

## Mida ESTIC teadlikult EI tee

- Ei avalda süüdimõistetute, kahtlustatavate ega „pedofiilide“ nimekirju.
- Ei tuvasta VPN-e, ei blokeeri välisriikide külastajaid ega püüa vältida riiklikku järelevalvet.
- Ei väida end anonüümseks ega lubaks, et kasutajat ei saa jälgida.
- Ei kraabi sisselogimise taga olevaid lehti ega möödu tehnilistest piirangutest.
