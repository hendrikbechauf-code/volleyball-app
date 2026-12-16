import { openBrowserAsync } from 'expo-web-browser';
import { Pressable, StyleSheet } from 'react-native';

import { Card, Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { brand } from '@/config/brand';
import { Spacing } from '@/constants/theme';

export default function LigaScreen() {
  return (
    <Screen title="Liga">
      <Card title="Tabelle und Spielplan">
        Die Liga-Daten kommen direkt von der SAMS-Seite des Verbands. Die Adresse der Staffel stellt
        der Admin pro Team ein.
      </Card>
      <Pressable
        accessibilityRole="link"
        onPress={() => openBrowserAsync(brand.leagueUrl)}
        style={({ pressed }) => [styles.button, { backgroundColor: brand.primaryColor }, pressed && styles.pressed]}>
        <ThemedText type="smallBold" style={styles.buttonText}>
          SAMS-Seite öffnen
        </ThemedText>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  button: {
    paddingVertical: Spacing.three,
    borderRadius: Spacing.three,
    alignItems: 'center',
  },
  buttonText: { color: '#ffffff' },
  pressed: { opacity: 0.7 },
});
