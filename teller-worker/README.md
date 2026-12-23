# Bezoekteller PartyKlik

Telt bezoek op partyklik.nl zonder cookies en toont het overzicht. Cloudflare Worker met een D1-database.

- `../assets/js/teller.js` stuurt vanaf de site losse gebeurtenissen ("pakketten bekeken, kwam van home").
- `src/index.js` controleert ze en telt ze op bij het dagtotaal. Alles buiten de vaste lijsten wordt geweigerd.
- `src/overzicht.js` maakt het overzicht. Openen: het adres van de Worker, gebruikersnaam mag alles zijn, wachtwoord is het secret `OVERZICHT_WACHTWOORD`.

## Wat we niet bewaren
Geen IP-adres, apparaat, tijdstip of nummer per bezoeker. Daardoor is "weg vanaf hier" een schatting: weergaven van een pagina min het aantal keren dat iemand vandaar doorklikte. Wie met de terugknop teruggaat en verder kijkt, telt toch als weg op de pagina die hij verliet.

## Eigen bezoek niet meetellen
Open op elk eigen apparaat één keer `https://partyklik.nl/#niet-meten`. Terugzetten: `#wel-meten`.

## Uitrollen
1. `npx wrangler d1 create partyklik-teller` en zet het id in `wrangler.toml` (geen geheim, mag in git).
2. `npx wrangler d1 execute partyklik-teller --remote --file=schema.sql`
3. `npx wrangler secret put OVERZICHT_WACHTWOORD` (laat een wachtwoordmanager het maken, minstens 16 tekens; zonder secret blijft het overzicht dicht).
4. `npx wrangler deploy` (wrangler 4.36 of nieuwer, anders ontbreekt de rem op misbruik)
5. Pas daarna de site met `teller.js` naar `main`.

## Uitzetten
Haal de regel met `teller.js` uit de pagina's. De site en het formulier werken zonder de teller gewoon door, ook als de teller zelf een storing heeft.

## Limiet en misbruik
Cijfers zijn met een script te vervalsen; daar zit alleen een rem per adres op. De teller staat op hetzelfde Cloudflare-account als het offerteformulier. Op het gratis plan delen ze één daglimiet voor verzoeken. Controleer bij het uitrollen welk plan actief is.

## Lokaal bekijken
`npx wrangler d1 execute partyklik-teller --local --file=schema.sql` en daarna
`npx wrangler dev --port 8787 --var PROEF:1 --var OVERZICHT_WACHTWOORD:alleen-lokaal-voorbeeld`.
Open de site via `http://localhost:<poort>`; die telt dan lokaal. Gebruik `PROEF` nooit op de echte Worker.
