-- Alleen dagtotalen. Geen regel per bezoeker, geen IP-adres, geen tijdstip.
CREATE TABLE IF NOT EXISTS teller (
  dag TEXT NOT NULL,
  soort TEXT NOT NULL,
  pagina TEXT NOT NULL,
  waarde TEXT NOT NULL,
  aantal INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (dag, soort, pagina, waarde)
);
