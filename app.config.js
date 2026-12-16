const { getBrand } = require('./brand.config');

/** Ergänzt die feste app.json um die Werte der gewählten Marke (White-Label). */
module.exports = ({ config }) => {
  const brand = getBrand();
  return {
    ...config,
    name: brand.name,
    slug: brand.slug,
    scheme: brand.scheme,
    ios: { ...config.ios, bundleIdentifier: brand.bundleId },
    android: { ...config.android, package: brand.bundleId },
    extra: {
      ...config.extra,
      brand: {
        key: brand.key,
        name: brand.name,
        primaryColor: brand.primaryColor,
        leagueUrl: brand.leagueUrl,
        supabaseUrl: brand.supabaseUrl,
        supabasePublishableKey: brand.supabasePublishableKey,
      },
    },
  };
};
