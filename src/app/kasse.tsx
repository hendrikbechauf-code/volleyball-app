import { Card, Screen } from '@/components/screen';

export default function KasseScreen() {
  return (
    <Screen title="Kasse">
      <Card title="Kassenstand">Gesamtstand und Salden aller Spieler (vom Admin abschaltbar).</Card>
      <Card title="Strafen">
        Strafen vom Schiedsgericht und teaminterne Strafen. Der Admin legt Strafen und Beträge fest.
      </Card>
      <Card title="Ausgaben">Ausgaben mit Beleg-Foto, Export als CSV.</Card>
    </Screen>
  );
}
