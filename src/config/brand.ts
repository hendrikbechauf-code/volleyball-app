import Constants from 'expo-constants';

export type Brand = {
  key: string;
  name: string;
  primaryColor: string;
  leagueUrl: string;
  supabaseUrl: string;
  supabasePublishableKey: string;
};

const fallback: Brand = {
  key: 'tus-esingen',
  name: 'TuS Esingen Volleyball',
  primaryColor: '#0B5CAD',
  leagueUrl: 'https://hvbv.sams-server.de',
  supabaseUrl: 'https://tcpvzlpqyezrjspgoilt.supabase.co',
  supabasePublishableKey: 'sb_publishable_GskD1f3n9YZR4O_2AB710w_rsFQo3iO',
};

/** Die Marke, mit der die App gebaut wurde (siehe brand.config.js). */
export const brand: Brand = (Constants.expoConfig?.extra?.brand as Brand | undefined) ?? fallback;
