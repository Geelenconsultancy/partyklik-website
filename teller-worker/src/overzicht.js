// Het overzicht als één HTML-pagina, zonder scripts.
import { PAGINAS, BRONNEN, VELDEN, KLIKKEN, minDagen } from "./index.js";

export function reken(rijen, van, tot) {
  const r = { bezoeken: 0, bronnen: {}, paginas: {}, klikken: {}, formulier: {} };
  const pag = (p) => (r.paginas[p] ??= { bekeken: 0, door: 0, half: 0 });
  for (const { dag, soort, pagina, waarde, aantal } of rijen) {
    if (dag <= van || dag > tot) continue;
    if (soort === "bekeken") {
      pag(pagina).bekeken += aantal;
      if (Object.hasOwn(BRONNEN, waarde)) {
        r.bezoeken += aantal;
        r.bronnen[waarde] = (r.bronnen[waarde] || 0) + aantal;
      } else pag(waarde).door += aantal;
    } else if (soort === "gelezen") {
      if (waarde === "50") pag(pagina).half += aantal;
    } else if (soort === "klik") r.klikken[waarde] = (r.klikken[waarde] || 0) + aantal;
    else if (soort === "formulier") r.formulier[waarde] = (r.formulier[waarde] || 0) + aantal;
  }
  for (const p of Object.values(r.paginas)) p.weg = Math.min(p.bekeken, Math.max(0, p.bekeken - p.door));
  r.contact = ["whatsapp", "bellen", "mail"].reduce((s, k) => s + (r.klikken[k] || 0), 0);
  return r;
}

const pct = (a, b) => (b ? Math.min(100, Math.round((a / b) * 100)) + "%" : "–");
const kort = (d) => new Intl.DateTimeFormat("nl-NL", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(d + "T12:00:00Z"));
const balk = (n, max) => `<i style="width:${max ? Math.max(n ? 1 : 0, (n / max) * 100) : 0}%"></i>`;
const rij = (naam, n, max, extra = "") => `<div class="rij"><span>${naam}</span><b class="spoor">${balk(n, max)}</b><span class="g">${n}${extra}</span></div>`;

export function overzicht(rijen, dagen, nu, proef) {
  const a = reken(rijen, minDagen(nu, dagen), nu);
  const v = reken(rijen, minDagen(nu, dagen * 2), minDagen(nu, dagen));
  const f = a.formulier;
  const eerst = (n, oud) => `<strong>${n}</strong><small>vorige periode: ${oud}</small>`;

  const weken = [];
  for (let i = 11; i >= 0; i--) {
    const tot = minDagen(nu, i * 7), w = reken(rijen, minDagen(nu, i * 7 + 7), tot);
    weken.push({ van: minDagen(nu, i * 7 + 6), tot, b: w.bezoeken, s: w.formulier.verstuurd || 0 });
  }
  const mw = Math.max(...weken.map((w) => w.b), 1);
  const bronnen = Object.entries(a.bronnen).sort((x, y) => y[1] - x[1]);
  const paginas = Object.entries(a.paginas).filter(([, p]) => p.bekeken).sort((x, y) => y[1].weg - x[1].weg);
  const stappen = [["Contactpagina bekeken", a.paginas.contact?.bekeken || 0], ["Begonnen met invullen", f.begonnen || 0],
    ...Object.entries(VELDEN).map(([k, n]) => [n + (k === "naam" || k === "email" ? " (verplicht)" : ""), f[k] || 0]), ["Aanvraag verstuurd", f.verstuurd || 0]];
  const ms = Math.max(...stappen.map((s) => s[1]), 1);

  return `<!doctype html><html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Bezoek en aanvragen PartyKlik</title><style>
:root{color-scheme:light dark;--bg:light-dark(#fff,#15121b);--ink:light-dark(#1b1720,#f5f1ea);--soft:light-dark(#5b5463,#bdb5c8);--line:light-dark(#e3dbe2,#3d3347);--spoor:light-dark(#f6edf3,#241d2d);--roze:light-dark(#c43d8a,#e25aa6)}
*{box-sizing:border-box;min-width:0}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 Inter,"Segoe UI",system-ui,sans-serif}
header{background:#191521;color:#f5f1ea;padding:28px 16px}main,header>div{max-width:1040px;margin:auto}main{padding:8px 0 48px}body>main{width:calc(100% - 32px)}
h1{font-size:30px;line-height:1.15;margin:0 0 14px}h2{font-size:21px;margin:36px 0 4px}p{margin:0 0 12px;color:var(--soft);max-width:68ch}
nav{display:flex;flex-wrap:wrap;gap:8px}nav a{color:#f5f1ea;border:1px solid #5a4f69;border-radius:22px;padding:9px 16px;text-decoration:none}nav a[aria-current]{background:#f5f1ea;color:#191521}
.k{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:20px;margin-top:24px}.k div{border-top:1px solid #5a4f69;padding-top:10px}.k strong{display:block;font-size:36px;line-height:1.1}.k small{display:block;color:#bdb5c8;font-size:14px}
.rij{display:grid;grid-template-columns:minmax(0,200px) minmax(0,1fr) 120px;gap:12px;align-items:center;padding:5px 0}.spoor{background:var(--spoor);height:20px;border-radius:0 4px 4px 0;display:block}.spoor i{display:block;height:20px;background:var(--roze);border-radius:0 4px 4px 0}.g{font-variant-numeric:tabular-nums}
table{width:100%;border-collapse:collapse}td,th{padding:9px 8px 9px 0;border-bottom:1px solid var(--line);text-align:right;font-variant-numeric:tabular-nums}td:first-child,th:first-child{text-align:left}th{font-size:14px;color:var(--soft);vertical-align:bottom}
.twee{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(380px,100%),1fr));gap:0 48px}.proef{background:#ffd84d;color:#191521;padding:10px 16px;text-align:center;font-weight:600}
@media(max-width:600px){.rij{grid-template-columns:minmax(0,118px) minmax(0,1fr) 78px;font-size:14px;gap:8px}table{font-size:14px}}
</style></head><body>${proef ? '<div class="proef">Proefversie op deze computer, geen echte cijfers</div>' : ""}
<header><div><h1>Bezoek en aanvragen</h1><nav aria-label="Periode">${[[7, "7 dagen"], [28, "4 weken"], [90, "3 maanden"], [365, "1 jaar"]].map(([d, n]) => `<a href="/?dagen=${d}"${d === dagen ? ' aria-current="page"' : ""}>${n}</a>`).join("")}</nav>
<div class="k"><div>Aanvragen${eerst(f.verstuurd || 0, v.formulier.verstuurd || 0)}</div><div>Bezoeken${eerst(a.bezoeken, v.bezoeken)}</div><div>Via Google${eerst(a.bronnen.google || 0, v.bronnen.google || 0)}</div><div>Klik op app, bel of mail${eerst(a.contact, v.contact)}</div></div></div></header>
<main>
${f.mislukt ? `<h2>Let op</h2><p>${f.mislukt} keer lukte het versturen van een aanvraag niet. De bezoeker kreeg toen een knop om te mailen of te appen.</p>` : ""}
<h2>Per week</h2><p>Bezoeken in de laatste twaalf weken, met het aantal aanvragen erachter.</p>
${weken.map((w) => rij(`${kort(w.van)} – ${kort(w.tot)}`, w.b, mw, w.s ? ` · ${w.s} aanvr.` : "")).join("")}
<h2>Waar mensen weggaan</h2><p>De pagina waar het bezoek ophield, met de meeste vertrekkers bovenaan. Dit is een schatting. Gaat iemand met de terugknop terug en kijkt hij daarna verder, dan telt hij hier toch als weg op de pagina die hij verliet. Bij weinig bezoek zeggen percentages weinig.</p>
<table><thead><tr><th>Pagina</th><th>Bekeken</th><th>Minstens half gelezen</th><th>Weg vanaf hier</th></tr></thead><tbody>
${paginas.map(([p, x]) => `<tr><td>${PAGINAS[p]}</td><td>${x.bekeken}</td><td>${pct(x.half, x.bekeken)}</td><td>${x.weg} (${pct(x.weg, x.bekeken)})</td></tr>`).join("") || '<tr><td colspan="4">Nog geen bezoek in deze periode.</td></tr>'}
</tbody></table>
<h2>Het offerteformulier</h2><p>Hoeveel mensen beginnen, welke velden ze invullen en hoeveel er versturen. Alleen naam en e-mailadres zijn verplicht: een lage balk bij een ander veld betekent dus niet dat mensen daar afhaken. Wat iemand invult, wordt niet bewaard.</p>
${stappen.map(([n, x]) => rij(n, x, ms)).join("")}
<div class="twee"><section><h2>Waar bezoekers vandaan komen</h2>${bronnen.map(([b, n]) => rij(BRONNEN[b], n, bronnen[0][1])).join("") || "<p>Nog geen bezoek.</p>"}</section>
<section><h2>Kliks op contact</h2>${Object.entries(KLIKKEN).map(([k, n]) => rij(n, a.klikken[k] || 0, Math.max(...Object.values(a.klikken), 1))).join("")}<p>Of iemand daarna echt belt of appt, is niet te zien.</p></section></div>
<h2>Goed om te weten</h2><p>Een bezoek is één keer binnenkomen op de site; wie twee keer komt, telt twee keer. De echte aantallen liggen iets hoger: wie een reclameblokker gebruikt of heeft gekozen om niet mee te tellen, zie je hier niet.</p>
</main></body></html>`;
}
