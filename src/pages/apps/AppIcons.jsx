// The app icons of FarmIntelytics' home screen (owner, 7 Dec 2026): each app its own solid icon, like a phone's
// apps, drawn here so they stay sharp at any size. No shadows or glows (UI rules).

const Tile = ({ bg, size, label, children }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label={label}>
    <rect width="64" height="64" rx="15" fill={bg} />
    {children}
  </svg>
);

/** FarmBuddy, the farm advisor: a chat bubble with a leaf. */
export function FarmBuddyIcon({ size = 64 }) {
  return (
    <Tile bg="#2E7D32" size={size} label="FarmBuddy">
      <path d="M14 20a7 7 0 0 1 7-7h22a7 7 0 0 1 7 7v15a7 7 0 0 1-7 7H28l-8 7v-7.4A7 7 0 0 1 14 35z" fill="#fff" />
      <path d="M24 34c0-8 6-13 15-13 0 9-5 14-13 14" fill="#2E7D32" />
      <path d="M25 35c3-4 6-7 10-10" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" fill="none" />
    </Tile>
  );
}

/** The EUDR field agent: a shield with a check, and a leaf at its foot. */
export function EudrAgentIcon({ size = 64 }) {
  return (
    <Tile bg="#1D4E89" size={size} label="EUDR agent">
      <path d="M32 11l17 6v12c0 11-7.3 19.5-17 23-9.7-3.5-17-12-17-23V17z" fill="#fff" />
      <path d="M24 31l6 6 11-12" stroke="#1D4E89" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d="M44 47c0-5 3.5-8 9-8 0 5.5-3.5 8.5-9 8.5z" fill="#8BC34A" />
    </Tile>
  );
}

/** Carbon survey: a leaf over a field, with a location pin (the farm's GPS point). */
export function CarbonSurveyIcon({ size = 64 }) {
  return (
    <Tile bg="#2D6A2C" size={size} label="Carbon survey">
      <path d="M14 46c6-3 12-4.5 18-4.5S44 43 50 46v4H14z" fill="#fff" fillOpacity="0.35" />
      <path d="M30 40c-9-2-13-10-11-21 9 0 16 5 16 14 0 3-1.5 5.5-5 7z" fill="#fff" />
      <path d="M22 22c4 4 7 9 8 17" stroke="#2D6A2C" strokeWidth="2.5" strokeLinecap="round" fill="none" />
      <path d="M44 22c-4.4 0-8 3.4-8 7.7 0 5.6 8 12.3 8 12.3s8-6.7 8-12.3c0-4.3-3.6-7.7-8-7.7z" fill="#FDE68A" />
      <circle cx="44" cy="29.5" r="3" fill="#2D6A2C" />
    </Tile>
  );
}

/** Plantation360: an oil palm inside a ring that goes all the way round. */
export function Plantation360Icon({ size = 64 }) {
  return (
    <Tile bg="#B45309" size={size} label="Plantation360">
      <circle cx="32" cy="32" r="24" stroke="#fff" strokeOpacity="0.45" strokeWidth="2.5" fill="none" strokeDasharray="125 26" />
      <g transform="translate(33.5 34) scale(1.3) translate(-33.5 -34)">
      <path d="M31 50l1.5-20h2L33 50z" fill="#fff" />
      <path d="M33.5 29c-3-6-9-8-15-6 5 0 9 2.5 13 7z M33.5 29c3-6 9-8 15-6-5 0-9 2.5-13 7z M33 29c-1-6-5-10-10-11 4 2 6.5 6 8 11z M34 29c1-6 5-10 10-11-4 2-6.5 6-8 11z M33.5 29c0-5 0-9-1-12 2 3 3 7 2.5 12z" fill="#fff" />
      <circle cx="31" cy="33" r="1.8" fill="#FDE68A" /><circle cx="36" cy="33" r="1.8" fill="#FDE68A" /><circle cx="33.5" cy="35" r="1.8" fill="#FDE68A" />
      </g>
    </Tile>
  );
}
