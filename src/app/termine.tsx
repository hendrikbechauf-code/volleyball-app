import { Card, Screen } from '@/components/screen';

export default function TermineScreen() {
  return (
    <Screen title="Termine">
      <Card title="Training, Spiele, Events">
        Alle Termine des Teams mit Zu-, Absage oder Vielleicht. Serientermine für das Training.
      </Card>
      <Card title="Spielbericht">
        Satzergebnisse und Zähl-Statistik (Aufschlagfehler, Asse, Blocks …) direkt am Spielfeldrand.
      </Card>
    </Screen>
  );
}
