import { Card, Screen } from '@/components/screen';
import { brand } from '@/config/brand';

export default function StartScreen() {
  return (
    <Screen title={brand.name}>
      <Card title="Nächster Termin">Hier erscheint der nächste Termin mit Zu- und Absage.</Card>
      <Card title="Offene Antworten">Termine, auf die du noch nicht geantwortet hast.</Card>
      <Card title="Dein Kassenstand">Dein aktueller Saldo in der Mannschaftskasse.</Card>
      <Card title="Letztes Spiel">Ergebnis und Statistik des letzten Spiels.</Card>
    </Screen>
  );
}
