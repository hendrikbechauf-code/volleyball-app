# Volleyball-App

Team-App für Volleyball-Mannschaften auf iOS und Android: Termine mit Zu- und Absagen,
Spielauswertung, Mannschaftskasse und Liga-Infos. Erster Verein: TuS Esingen (HVbV, Bezirksliga).

## Technik

- App: React Native mit [Expo](https://docs.expo.dev) und Expo Router, TypeScript
- Backend: Supabase (Postgres, Login, Row Level Security), Region Frankfurt (eu-central-1)
- Datenbankschema: `supabase/migrations/`

## Starten

```bash
npm install
npx expo start
```

Dann die App mit Expo Go auf dem Handy öffnen (QR-Code scannen) oder `w` für die Web-Ansicht drücken.

Prüfen vor jedem Commit:

```bash
npm run typecheck
```

## White-Label

Jeder Verein ist eine Marke in `brand.config.js` (Name, App-Kennung, Farbe, SAMS-Adresse).
Gebaut wird mit `APP_BRAND=<schlüssel>`, Standard ist `tus-esingen`.

## Aufbau

| Ordner | Inhalt |
| --- | --- |
| `src/app/` | Bildschirme (ein File pro Route): Start, Termine, Liga, Kasse, Mehr |
| `src/components/` | Wiederverwendbare Bausteine |
| `src/config/` | Marke und Tab-Leiste |
| `supabase/migrations/` | Datenbankschema mit Rechten pro Rolle |

## Stand

Version 1 im Aufbau. Funktionsplan: siehe Projekt-Dokument „Funktionsplan Volleyball-App TuS Esingen“.
