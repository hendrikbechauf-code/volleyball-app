import { Card, Screen } from '@/components/screen';

export default function MehrScreen() {
  return (
    <Screen title="Mehr">
      <Card title="Mitglieder">Mitglieder mit Rolle, Position und Kontakt. Neue Mitglieder einladen.</Card>
      <Card title="Statistik">Saisonwerte pro Spieler und Team.</Card>
      <Card title="Übungen">Übungsbibliothek und Trainingspläne (Version 2).</Card>
      <Card title="Einstellungen">Team, Strafenkatalog, Sichtbarkeit der Salden, Benachrichtigungen.</Card>
    </Screen>
  );
}
