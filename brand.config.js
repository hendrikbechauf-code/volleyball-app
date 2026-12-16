/**
 * White-Label: Jede Vereins-App ist eine "Marke" mit eigenem Namen, Kennung und Farbe.
 * Auswahl beim Bauen über die Umgebungsvariable APP_BRAND (Standard: tus-esingen).
 * Beispiel: APP_BRAND=tus-esingen npx expo start
 */
// Gemeinsames Backend für alle Vereine. Der Publishable Key ist für die App gedacht und darf
// im Code stehen; die Daten schützt Row Level Security in der Datenbank.
const backend = {
  supabaseUrl: 'https://dtujgrdffeyredelgdjq.supabase.co',
  supabasePublishableKey: 'sb_publishable_zasNOBnHso_FtiE8ZbKpHA_VJIkUCc4',
};

const brands = {
  'tus-esingen': {
    name: 'TuS Esingen Volleyball',
    slug: 'tus-esingen-volleyball',
    scheme: 'tusesingen',
    bundleId: 'de.tusesingen.volleyball',
    primaryColor: '#0B5CAD',
    // Startseite des HVbV im SAMS-System; die genaue Staffel-Seite stellt der Admin pro Team ein.
    leagueUrl: 'https://hvbv.sams-server.de',
  },
};

function getBrand() {
  const key = process.env.APP_BRAND ?? 'tus-esingen';
  const brand = brands[key];
  if (!brand) {
    throw new Error(`Unbekannte Marke "${key}". Verfügbar: ${Object.keys(brands).join(', ')}`);
  }
  return { key, ...brand, ...backend };
}

module.exports = { brands, getBrand };
