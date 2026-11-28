/**
 * The settings pages, in navigation order. Add a page by adding an entry here and a
 * route file `app.settings.<id>.tsx` (spec 09).
 */
export const SETTINGS_SECTIONS = [
  { id: 'profile', path: '/app/settings/profile', title: 'Profile', description: 'Your name and account' },
  { id: 'vault', path: '/app/settings/vault', title: 'Key vault', description: 'Passphrase and unlocking' },
  { id: 'connections', path: '/app/settings/connections', title: 'Connections', description: 'Provider API keys' },
] as const
