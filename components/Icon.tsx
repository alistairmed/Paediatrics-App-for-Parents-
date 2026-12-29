import React from 'react';

/**
 * Simple line icons drawn for Paeds Pouch, used instead of emoji (which look
 * different on every phone and break the no-emoji rule). 24x24, stroke uses
 * the current text colour, so icons follow the palette and contrast.
 */
const PATHS = {
  home: ['M3 11l9-8 9 8', 'M5 10v10h14V10', 'M10 20v-6h4v6'],
  help: ['M9 3h6v6h6v6h-6v6H9v-6H3V9h6z'],
  alert: ['M12 3l10 18H2z', 'M12 10v4', 'M12 17.5v.5'],
  pill: ['M7 8h10a4 4 0 0 1 0 8H7a4 4 0 0 1 0-8z', 'M12 8v8'],
  chart: ['M3 3v18h18', 'M7 15l4-4 3 3 5-6'],
  calendar: ['M4 6h16v14H4z', 'M4 10h16', 'M8 3v5', 'M16 3v5'],
  overview: ['M4 21V7l8-4 8 4v14', 'M3 21h18', 'M12 9v6', 'M9 12h6'],
  clock: ['M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18z', 'M12 7v5l3 2'],
  family: ['M8 5a3 3 0 1 1 0 6 3 3 0 0 1 0-6z', 'M16 7a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z', 'M2 20c0-3 3-5 6-5s6 2 6 5', 'M14 15.5c3.5-.5 8 1 8 4.5'],
  monitor: ['M3 5h18v11H3z', 'M8 21h8', 'M12 16v5', 'M6 11h3l2-3 2 5 2-2h3'],
  flask: ['M9 3h6', 'M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3', 'M7.5 15h9'],
  mail: ['M3 6h18v12H3z', 'M3 6l9 7 9-7'],
  printer: ['M6 9V3h12v6', 'M6 18H4V9h16v9h-2', 'M6 14h12v7H6z'],
  file: ['M6 3h8l5 5v13H6z', 'M14 3v5h5', 'M9 13h7', 'M9 17h7'],
  ruler: ['M3 17L17 3l4 4L7 21z', 'M7 13l2 2', 'M10 10l2 2', 'M13 7l2 2'],
  syringe: ['M14 6l4 4-9 9H5v-4z', 'M17 3l4 4', 'M19 5l-3 3', 'M5 19l-2 2', 'M10 10l2 2'],
  book: ['M4 6a3 3 0 0 1 3-3h11v18H7a3 3 0 0 1-3-3z', 'M4 18a3 3 0 0 1 3-3h11'],
  star: ['M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z'],
  footprints: ['M8 3c2 0 3 2 3 5s-1 5-3 5-3-2-3-5 1-5 3-5z', 'M6 16h4v1a2 2 0 0 1-4 0z', 'M16 6c2 0 3 2 3 5s-1 5-3 5-3-2-3-5 1-5 3-5z', 'M14 19h4v.5a2 2 0 0 1-4 0z'],
  chat: ['M4 5h16v11H9l-5 4z'],
  sun: ['M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8z', 'M12 2v2', 'M12 20v2', 'M2 12h2', 'M20 12h2', 'M4.9 4.9l1.4 1.4', 'M17.7 17.7l1.4 1.4', 'M4.9 19.1l1.4-1.4', 'M17.7 6.3l1.4-1.4'],
  heart: ['M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11z'],
  moon: ['M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z'],
  child: ['M12 4a8 8 0 1 1 0 16 8 8 0 0 1 0-16z', 'M9 11h.01', 'M15 11h.01', 'M9.5 15a3.5 3.5 0 0 0 5 0', 'M12 4c1.2 1 1.2 2.2 0 3'],
  shield: ['M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z', 'M9 12l2 2 4-4'],
  folder: ['M3 6h6l2 2h10v11H3z'],
  thermometer: ['M10 4a2 2 0 0 1 4 0v10a4 4 0 1 1-4 0z', 'M12 9v7'],
  drop: ['M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z'],
  bowl: ['M3 11h18a9 9 0 0 1-18 0z', 'M8 7c0-1.5 1-2 1-3.5', 'M12 7c0-1.5 1-2 1-3.5', 'M16 7c0-1.5 1-2 1-3.5'],
  pencil: ['M4 20l1-5L15.5 4.5a2.1 2.1 0 0 1 3 3L8 18z', 'M13.5 6.5l3 3'],
  check: ['M5 12l5 5 9-10'],
  menu: ['M4 7h16', 'M4 12h16', 'M4 17h16'],
  close: ['M6 6l12 12', 'M18 6L6 18'],
  arrowRight: ['M5 12h14', 'M13 6l6 6-6 6'],
  anchor: ['M12 3a2 2 0 1 1 0 4 2 2 0 0 1 0-4z', 'M12 7v14', 'M5 13a7 7 0 0 0 14 0', 'M8 10h8'],
  bottle: ['M10 3h4', 'M10 3v3l-2 3v12h8V9l-2-3V3', 'M8 13h8'],
  camera: ['M3 8h4l2-3h6l2 3h4v11H3z', 'M12 10a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7z'],
  cloud: ['M7 18a4 4 0 0 1-.5-8A6 6 0 0 1 18 9a4.5 4.5 0 0 1 0 9z'],
  copy: ['M8 8h12v12H8z', 'M4 16V4h12'],
  download: ['M12 4v11', 'M7 10l5 5 5-5', 'M4 20h16'],
  external: ['M14 4h6v6', 'M20 4l-9 9', 'M18 14v6H4V6h6'],
  flag: ['M5 21V4', 'M5 4h12l-2 4 2 4H5'],
  globe: ['M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18z', 'M3 12h18', 'M12 3c3 3 3 15 0 18', 'M12 3c-3 3-3 15 0 18'],
  leaf: ['M5 19c0-9 6-14 15-14 0 9-5 15-14 15z', 'M5 19l8-8'],
  lightbulb: ['M9 18h6', 'M10 21h4', 'M12 3a6 6 0 0 1 4 10.5c-.8.8-1 1.5-1 2.5H9c0-1-.2-1.7-1-2.5A6 6 0 0 1 12 3z'],
  lock: ['M5 11h14v10H5z', 'M8 11V7a4 4 0 0 1 8 0v4'],
  mapPin: ['M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z', 'M12 7a2 2 0 1 1 0 4 2 2 0 0 1 0-4z'],
  plus: ['M12 5v14', 'M5 12h14'],
  phone: ['M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z'],
  rocket: ['M12 3c3 2 5 6 4 11l-4 3-4-3c-1-5 1-9 4-11z', 'M12 9a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3z', 'M8 14l-3 3 3 1', 'M16 14l3 3-3 1'],
  scissors: ['M6 4a3 3 0 1 1 0 6 3 3 0 0 1 0-6z', 'M6 14a3 3 0 1 1 0 6 3 3 0 0 1 0-6z', 'M8.5 8.5L20 19', 'M8.5 15.5L20 5'],
  search: ['M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13z', 'M15.5 15.5L21 21'],
  settings: ['M12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6z', 'M12 2v3', 'M12 19v3', 'M2 12h3', 'M19 12h3', 'M4.9 4.9L7 7', 'M17 17l2.1 2.1', 'M4.9 19.1L7 17', 'M17 7l2.1-2.1'],
  sparkle: ['M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z', 'M19 3v4', 'M17 5h4'],
  speaker: ['M4 9h4l5-4v14l-5-4H4z', 'M16 9a4 4 0 0 1 0 6', 'M19 6a8 8 0 0 1 0 12'],
  sprout: ['M12 21v-9', 'M12 12c0-4-3-6-7-6 0 4 3 6 7 6z', 'M12 14c0-3 2.5-5 6-5 0 3-2.5 5-6 5z'],
  target: ['M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18z', 'M12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10z', 'M12 11a1 1 0 1 1 0 2 1 1 0 0 1 0-2z'],
  virus: ['M12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10z', 'M12 2v5', 'M12 17v5', 'M2 12h5', 'M17 12h5', 'M5 5l3.5 3.5', 'M15.5 15.5L19 19', 'M5 19l3.5-3.5', 'M15.5 8.5L19 5'],
  wave: ['M3 10c3-3 6 3 9 0s6 3 9 0', 'M3 16c3-3 6 3 9 0s6 3 9 0'],
  wind: ['M3 8h11a3 3 0 1 0-3-3', 'M3 12h16a3 3 0 1 1-3 3', 'M3 16h8'],
} as const;

export type IconName = keyof typeof PATHS;
export const ICON_NAMES = Object.keys(PATHS) as IconName[];

interface IconProps {
  name: IconName;
  className?: string;
  /** Give a label only when the icon stands alone and carries meaning. */
  label?: string;
}

export const Icon: React.FC<IconProps> = ({ name, className = 'w-6 h-6', label }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={`shrink-0 ${className}`}
    data-icon={name}
    {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true, focusable: false })}
  >
    {PATHS[name].map(d => <path key={d} d={d} />)}
  </svg>
);
