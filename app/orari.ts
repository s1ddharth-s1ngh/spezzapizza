// Orari dalla bio Instagram. Sono scritti anche in page.tsx: aggiornare entrambi.
const PRANZO = [11, 15] as const;
const CENA = [17, 22] as const;
const GIORNI = ["domenica", "lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato"];

// Post del 19/12/2026: aperti tutti i giorni fino al 10 gennaio incluso, tranne Natale.
const FINE_FESTE = "2027-01-10";
const NATALE = "2026-12-25";

const roma = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Rome",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

const iso = (giorno: Date) => giorno.toISOString().slice(0, 10);

function fasce(giorno: Date) {
  if (iso(giorno) === NATALE) return [];
  if (giorno.getUTCDay() === 0) return [CENA];
  if (giorno.getUTCDay() === 2 && iso(giorno) > FINE_FESTE) return [];
  return [PRANZO, CENA];
}

export function stato(adesso: Date) {
  const p = Object.fromEntries(roma.formatToParts(adesso).map(({ type, value }) => [type, Number(value)]));
  const ora = p.hour + p.minute / 60;
  const giorno = new Date(Date.UTC(p.year, p.month - 1, p.day));
  const feste = iso(giorno) <= FINE_FESTE;

  for (let tra = 0; tra < 8; tra++) {
    for (const [apre, chiude] of fasce(giorno)) {
      if (tra === 0 && ora >= chiude) continue;
      if (tra === 0 && ora >= apre) return { aperto: true, feste, testo: `Aperto, chiude alle ${chiude}:00` };
      const quando = ["", "domani "][tra] ?? `${GIORNI[giorno.getUTCDay()]} `;
      return { aperto: false, feste, testo: `Chiuso, apre ${quando}alle ${apre}:00` };
    }
    giorno.setUTCDate(giorno.getUTCDate() + 1);
  }
  return { aperto: false, feste, testo: "Chiuso" };
}
