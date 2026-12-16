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
  supabaseUrl: 'https://dtujgrdffeyredelgdjq.supabase.co',
  supabasePublishableKey: 'sb_publishable_zasNOBnHso_FtiE8ZbKpHA_VJIkUCc4',
};

/** Die Marke, mit der die App gebaut wurde (siehe brand.config.js). */
export const brand: Brand = (Constants.expoConfig?.extra?.brand as Brand | undefined) ?? fallback;
