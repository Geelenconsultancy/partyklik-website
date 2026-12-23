// PartyKlik — bezoekteller zonder cookies (Cloudflare Worker + D1).
//
// POST /        telt één gebeurtenis op bij het dagtotaal (assets/js/teller.js stuurt die).
// GET /         het overzicht, achter een wachtwoord (secret OVERZICHT_WACHTWOORD).
//
// Er wordt nooit iets over een persoon bewaard: geen IP-adres, geen browser, geen tijdstip,
// geen nummer per bezoeker. Alleen "op dag X is Y zo vaak gebeurd". Alles wat niet in de
// lijsten hieronder staat, wordt geweigerd; de tabel kan dus niet vollopen met onzin.
//
// Zonder nummer per bezoeker weten we toch waar mensen weggaan: elke paginaweergave meldt
// van welke pagina op de site iemand kwam. Weergaven van een pagina min de keren dat iemand
// vandaar doorklikte = de keren dat het bezoek daar ophield.

import { overzicht } from "./overzicht.js";

export const PAGINAS = {
  home: "Home", pakketten: "Pakketten",
  "photobooth-bruiloft": "Bruiloft", "photobooth-bedrijfsfeest": "Bedrijfsfeest", "over-ons": "Over ons", projecten: "Projecten", faq: "Veelgestelde vragen",
  contact: "Contact en offerte", bedankt: "Bedankt", "algemene-voorwaarden": "Voorwaarden", privacy: "Privacy", 404: "Pagina niet gevonden",
};
export const BRONNEN = {
  google: "Google", zoek: "Andere zoekmachine", instagram: "Instagram", facebook: "Facebook",
  linkedin: "LinkedIn", ander: "Andere website", direct: "Direct of onbekend",
};
export const VELDEN = { naam: "Naam", email: "E-mailadres", telefoon: "Telefoon", datum: "Datum", pakket: "Pakket", locatie: "Locatie", bericht: "Bericht" };
export const KLIKKEN = { whatsapp: "WhatsApp", bellen: "Bellen", mail: "Mailen", instagram: "Instagram" };

const GELDIG = {
  bekeken: new Set([...Object.keys(PAGINAS), ...Object.keys(BRONNEN)]),
  gelezen: new Set(["25", "50", "75", "100"]),
  klik: new Set(Object.keys(KLIKKEN)),
  formulier: new Set(["begonnen", ...Object.keys(VELDEN), "verstuurd", "mislukt"]),
};
const HERKOMST = ["https://partyklik.nl", "https://www.partyklik.nl"];
const BOTS = /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|monitor|curl|python|wget/i;

export function vandaag(nu = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Amsterdam", year: "numeric", month: "2-digit", day: "2-digit" }).format(nu);
}

export function leesGebeurtenis(tekst) {
  let g;
  try { g = JSON.parse(tekst); } catch { return null; }
  if (!g || typeof g.s !== "string" || typeof g.p !== "string" || typeof g.w !== "string") return null;
  if (!Object.hasOwn(GELDIG, g.s) || !Object.hasOwn(PAGINAS, g.p) || !GELDIG[g.s].has(g.w)) return null;
  if (g.s === "formulier" && g.p !== "contact") return null;
  return g;
}

async function magKijken(request, env) {
  const goed = env.OVERZICHT_WACHTWOORD;
  if (!goed || goed.length < 16) return false; // niet (goed) ingesteld: dicht
  const m = /^Basic (.+)$/.exec(request.headers.get("Authorization") || "");
  if (!m) return false;
  let gegeven;
  try {
    const tekst = new TextDecoder().decode(Uint8Array.from(atob(m[1]), (c) => c.charCodeAt(0)));
    gegeven = tekst.slice(tekst.indexOf(":") + 1);
  } catch { return false; }
  const hash = async (s) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
  const [a, b] = await Promise.all([hash(gegeven), hash(goed)]);
  let verschil = 0;
  for (let i = 0; i < a.length; i++) verschil |= a[i] ^ b[i];
  return verschil === 0;
}

// Rem op misbruik. Cloudflare gebruikt het adres hiervoor kort als sleutel; wij bewaren het niet.
async function teVaak(rem, request) {
  if (!rem) return false;
  const { success } = await rem.limit({ key: request.headers.get("CF-Connecting-IP") || "onbekend" });
  return !success;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const proef = env.PROEF === "1"; // alleen lokaal: wrangler dev --var PROEF:1

    if (request.method === "POST") {
      const herkomst = request.headers.get("Origin") || "";
      const ok = HERKOMST.includes(herkomst) || (proef && herkomst.startsWith("http://localhost:"));
      if (!ok) return new Response(null, { status: 403 });
      if (BOTS.test(request.headers.get("User-Agent") || "bot")) return new Response(null, { status: 204 });
      if (!(Number(request.headers.get("Content-Length")) <= 200)) return new Response(null, { status: 413 });
      if (await teVaak(env.REM_TELLEN, request)) return new Response(null, { status: 429 });
      const tekst = await request.text();
      const g = tekst.length <= 200 ? leesGebeurtenis(tekst) : null;
      if (!g) return new Response(null, { status: 400 });
      await env.DB.prepare(
        "INSERT INTO teller (dag, soort, pagina, waarde, aantal) VALUES (?1, ?2, ?3, ?4, 1) " +
        "ON CONFLICT (dag, soort, pagina, waarde) DO UPDATE SET aantal = aantal + 1"
      ).bind(vandaag(), g.s, g.p, g.w).run();
      return new Response(null, { status: 204 });
    }

    if (request.method !== "GET" || url.pathname !== "/") return new Response("Niet gevonden", { status: 404 });
    if (await teVaak(env.REM_INLOGGEN, request)) return new Response("Te vaak geprobeerd. Wacht een minuut.", { status: 429 });
    if (!(await magKijken(request, env))) {
      return new Response("Vul het wachtwoord in om het overzicht te zien.", {
        status: 401,
        headers: { "WWW-Authenticate": 'Basic realm="PartyKlik overzicht", charset="UTF-8"', "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
      });
    }
    const dagen = [7, 28, 90, 365].includes(+url.searchParams.get("dagen")) ? +url.searchParams.get("dagen") : 28;
    const { results } = await env.DB.prepare("SELECT dag, soort, pagina, waarde, aantal FROM teller WHERE dag > ?1")
      .bind(minDagen(vandaag(), Math.max(dagen * 2, 84))).all();
    return new Response(overzicht(results, dagen, vandaag(), proef), {
      headers: {
        "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex",
        "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'",
        "Referrer-Policy": "no-referrer", "X-Content-Type-Options": "nosniff",
      },
    });
  },
};

export function minDagen(dag, n) {
  const d = new Date(dag + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
}
