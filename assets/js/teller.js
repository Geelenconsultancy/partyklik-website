// PartyKlik — telt bezoek zonder cookies. Stuurt alleen losse gebeurtenissen ("pakketten
// bekeken, kwam van home") naar onze eigen teller (teller-worker/). Geen nummer per bezoeker,
// niets over wat iemand invult. Gaat er iets mis, dan merkt de bezoeker daar niets van.
(function () {
  "use strict";
  var host = location.hostname;
  var lokaal = host === "localhost";
  if (!lokaal && !/^(www\.)?partyklik\.nl$/.test(host)) return;
  var ADRES = lokaal ? "http://localhost:8787/" : "https://partyklik-teller.geelenconsultancy.workers.dev/";

  // Niet meetellen: partyklik.nl/#niet-meten (en weer wel: #wel-meten). Alleen dan bewaren
  // we iets in de browser. Voor bezoekers die dat willen en voor onze eigen apparaten.
  var uit = false;
  function keuze() {
    var h = location.hash;
    // Hash weghalen: anders komt de melding bij verversen terug en doet een tweede klik niets.
    if (h === "#niet-meten" || h === "#wel-meten") history.replaceState(null, "", location.pathname + location.search);
    try {
      if (h === "#niet-meten") {
        localStorage.setItem("pk-niet-meten", "1");
        alert("Dit apparaat telt niet meer mee in de bezoekcijfers.");
      } else if (h === "#wel-meten") {
        localStorage.removeItem("pk-niet-meten");
        alert("Dit apparaat telt weer mee in de bezoekcijfers.");
      }
      uit = localStorage.getItem("pk-niet-meten") === "1";
    } catch (e) {
      // Browser staat bewaren niet toe: dan in elk geval nu niet tellen, en dat eerlijk zeggen.
      if (h === "#niet-meten") {
        uit = true;
        alert("Je browser staat niet toe dat we deze keuze bewaren. Op deze pagina tellen we je nu niet mee.");
      }
    }
  }
  keuze();
  window.addEventListener("hashchange", keuze);

  var PAGINAS = ["pakketten", "photobooth-bruiloft", "photobooth-bedrijfsfeest", "over-ons", "projecten", "faq", "contact", "bedankt", "algemene-voorwaarden", "privacy"];
  function naam(pad) {
    var p = pad.replace(/^\//, "").replace(/\.html$/, "");
    if (p === "" || p === "index") return "home";
    return PAGINAS.indexOf(p) > -1 ? p : "404";
  }
  var pagina = naam(location.pathname);

  function tel(soort, waarde) {
    if (uit || navigator.webdriver || !navigator.sendBeacon) return;
    try { navigator.sendBeacon(ADRES, JSON.stringify({ s: soort, p: pagina, w: waarde })); } catch (e) {}
  }
  window.pkTel = tel; // contact.html meldt hiermee of versturen lukte

  // Waar kwam iemand vandaan? Alleen de soort site gaat mee, niet het adres.
  function vandaan() {
    if (!document.referrer) return "direct";
    var u;
    try { u = new URL(document.referrer); } catch (e) { return "ander"; }
    var h = u.hostname;
    if (h.replace(/^www\./, "") === host.replace(/^www\./, "")) return naam(u.pathname);
    if (/(^|\.)google\.[a-z.]+$/.test(h) || h === "com.google.android.googlequicksearchbox") return "google";
    if (/(^|\.)(bing|duckduckgo|ecosia|yahoo|startpage)\./.test(h)) return "zoek";
    if (/(^|\.)instagram\.com$/.test(h)) return "instagram";
    if (/(^|\.)facebook\.com$/.test(h)) return "facebook";
    if (/(^|\.)(linkedin\.com|lnkd\.in)$/.test(h)) return "linkedin";
    return "ander";
  }

  // Verversen en de terugknop tellen niet als nieuwe weergave.
  var nav = window.performance && performance.getEntriesByType && performance.getEntriesByType("navigation")[0];
  var nieuw = !nav || nav.type === "navigate";
  // Hoe ver is de pagina gelezen? Pas tellen vanaf de eerste keer scrollen of als alles past.
  function lezen() {
    var stappen = [25, 50, 75, 100];
    var meet = function () {
      var onder = window.scrollY + window.innerHeight;
      var hoogte = document.documentElement.scrollHeight;
      while (stappen.length && (onder / hoogte) * 100 >= stappen[0] - 1) tel("gelezen", String(stappen.shift()));
      if (!stappen.length) window.removeEventListener("scroll", meet);
    };
    window.addEventListener("scroll", meet, { passive: true });
    if (document.documentElement.scrollHeight <= window.innerHeight + 4) meet();
  }

  function begin() { if (nieuw) { tel("bekeken", vandaan()); lezen(); } }
  // Chrome laadt een pagina soms alvast vóór iemand hem opent: pas tellen als hij echt in beeld komt.
  if (document.prerendering) document.addEventListener("prerenderingchange", begin, { once: true });
  else begin();

  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[href]");
    if (!a) return;
    var h = a.getAttribute("href");
    if (h.indexOf("https://wa.me/") === 0) tel("klik", "whatsapp");
    else if (h.indexOf("tel:") === 0) tel("klik", "bellen");
    else if (h.indexOf("mailto:") === 0) tel("klik", "mail");
    else if (h.indexOf("https://www.instagram.com/") === 0) tel("klik", "instagram");
  });

  // Formulier: alleen dát een veld is ingevuld, nooit wat erin staat.
  var form = document.getElementById("offerteformulier");
  if (form) {
    var velden = ["naam", "email", "telefoon", "datum", "pakket", "locatie", "bericht"];
    var gehad = {};
    var veld = function (e) {
      if (!gehad.begonnen) { gehad.begonnen = 1; tel("formulier", "begonnen"); }
      var id = e.target.id;
      if (e.type === "change" && velden.indexOf(id) > -1 && e.target.value && !gehad[id]) { gehad[id] = 1; tel("formulier", id); }
    };
    form.addEventListener("input", veld);
    form.addEventListener("change", veld);
    // Bij versturen ook meetellen wat al klaarstond, zoals het pakket uit ?pakket=premium.
    form.addEventListener("submit", function () {
      velden.forEach(function (id) {
        var v = document.getElementById(id);
        if (v && v.value && !gehad[id]) { gehad[id] = 1; tel("formulier", id); }
      });
    });
  }
})();
