/** Die fünf Reiter der App, in der Reihenfolge der Tab-Leiste. */
export const AppTabRoutes = [
  { name: 'index', href: '/', label: 'Start', sf: 'house', md: 'home' },
  { name: 'termine', href: '/termine', label: 'Termine', sf: 'calendar', md: 'calendar_month' },
  { name: 'liga', href: '/liga', label: 'Liga', sf: 'list.number', md: 'leaderboard' },
  { name: 'kasse', href: '/kasse', label: 'Kasse', sf: 'eurosign.circle', md: 'euro' },
  { name: 'mehr', href: '/mehr', label: 'Mehr', sf: 'ellipsis.circle', md: 'more_horiz' },
] as const;
