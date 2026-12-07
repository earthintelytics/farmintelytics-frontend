// The apps inside FarmIntelytics, the phone app (owner, 7 Dec 2026). One list for the home screen, the sign-in and
// the download page, so they always show the same apps, names and icons.
import { EudrAgentIcon, FarmBuddyIcon, Plantation360Icon } from './AppIcons';

export const APPS = [
  { id: 'ffb', name: 'Plantation360', short: 'Plantation360', Logo: Plantation360Icon,
    text: 'Fresh fruit bunches counted block by block at harvest.', modules: ['ffb-counter'] },
  // FarmBuddy is for organisations with a monitoring service: any crop monitored, or farm monitoring (smallholders).
  { id: 'buddy', name: 'FarmBuddy', short: 'FarmBuddy', Logo: FarmBuddyIcon, monitoring: true,
    text: 'Ask the farm advisor by voice or text; alerts and where to walk.', modules: ['group-monitoring'] },
  { id: 'eudr', name: 'EUDR field agent', short: 'EUDR agent', Logo: EudrAgentIcon,
    text: 'Legality forms farm by farm and ground visits to flagged farms, without signal.', modules: ['smallholder-eudr', 'eudr-check'] },
];

/** Whether the organisation has the service an app needs (the same rule as the server's app_settings.offers). */
export const offered = (app, profile) => {
  if (app.monitoring && (profile.crops || []).length) return true;
  const mods = profile.modules || [];
  return app.modules.some((id) => mods.includes(id));
};

// The app tapped before signing in: opened straight after the sign-in.
export const OPEN_AFTER_SIGN_IN = 'fi_open_app';
