import type { ReactNode } from 'react';
import type { IconId } from '../data/beats';

export type UiIcon = IconId | 'play' | 'speaker' | 'sound' | 'muted' | 'lock' | 'home' | 'again' | 'check' | 'jump' | 'climb' | 'mouse' | 'slow' | 'fast' | 'log' | 'low' | 'medium' | 'high' | 'eye';

const FISH = <path d="M4 24c8-12 22-12 30 0l9-8v16l-9-8C26 36 12 36 4 24Zm9-3.2a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4Z" fillRule="evenodd" />;
const line = { fill: 'none', stroke: 'currentColor', strokeWidth: 4, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

const ICONS: Record<UiIcon, ReactNode> = {
  net: <g {...line} strokeWidth={3}><path d="M6 12h36M9 12c0 18 7 28 15 28s15-10 15-28M17 12c0 14 3 24 7 28M31 12c0 14-3 24-7 28M10 21h28M14 31h20" /></g>,
  noFish: <><g opacity=".45">{FISH}</g><path d="M9 40 39 8" {...line} /></>,
  fish: FISH,
  boat: <path d="M23 5v22H10C12 18 17 10 23 5Zm3 4c6 4 10 10 11 18H26V9ZM4 31h40c-2 7-6 11-11 11H15C10 42 6 38 4 31Z" />,
  walk: <path d="M15 5c5 0 7 6 6 12-.6 4-3 6-6 6s-5-3-5.500-7C9 10 11 5 15 5Zm-4 21 9-1c1 5-1 9-4.500 9S11 31 11 26ZM33 14c4 0 6 5 5.500 11-.5 4-2.500 7-5.500 7s-5.400-2-6-6c-1-6 1-12 6-12Zm-5 20 9 1c0 5-1 8-4.500 8S27 39 28 34Z" />,
  bread: <path d="M24 9c12 0 20 6 20 14 0 4-2 6-4 7v5c0 3-2 5-5 5H13c-3 0-5-2-5-5v-5c-2-1-4-3-4-7C4 15 12 9 24 9Zm-9 7-3 7 4 1 3-7-4-1Zm9-1-2 8 4 1 2-8-4-1Zm9 2-2 7 4 1 2-7-4-1Z" fillRule="evenodd" />,
  basket: <path d="M13 20a11 11 0 0 1 22 0h9l-4 20a3 3 0 0 1-3 2H11a3 3 0 0 1-3-2L4 20h9Zm4 0h14a7 7 0 0 0-14 0Zm-3 6 1 10h4l-1-10h-4Zm8 0v10h4V26h-4Zm8 0-1 10h4l1-10h-4Z" fillRule="evenodd" />,
  wind: <path d="M5 18h24a6 6 0 1 0-6-6M5 26h33a6 6 0 1 1-6 6M5 34h16a5 5 0 1 1-5 5" {...line} />,
  flame: <path d="M25 3c2 9 13 14 13 27a14 14 0 0 1-28 0c0-7 4-10 6-16 3 2 4 5 4 8 4-4 6-11 5-19Zm-1 23c-4 4-5 6-5 9a5 5 0 0 0 10 0c0-3-1-5-5-9Z" fillRule="evenodd" />,
  speech: <path d="M8 6h32a4 4 0 0 1 4 4v20a4 4 0 0 1-4 4H24L13 44V34H8a4 4 0 0 1-4-4V10a4 4 0 0 1 4-4Zm16 22c6-4 9-7 9-11a4.500 4.500 0 0 0-9-1 4.500 4.500 0 0 0-9 1c0 4 3 7 9 11Z" fillRule="evenodd" />,
  water: <path d="M24 3c8 11 14 18 14 26a14 14 0 0 1-28 0C10 21 16 14 24 3Zm-8 26c0 5 3 8 7 8.500v-4c-2 0-3.500-2-3.500-4.500H16Z" fillRule="evenodd" />,
  map: <path d="M24 3a14 14 0 0 1 14 14c0 9-9 17-14 27-5-10-14-18-14-27A14 14 0 0 1 24 3Zm0 8a6 6 0 1 0 0 12 6 6 0 0 0 0-12Z" fillRule="evenodd" />,
  heart: <path d="M24 42C12 33 4 26 4 16 4 9 9 5 15 5c4 0 7 2 9 6 2-4 5-6 9-6 6 0 11 4 11 11 0 10-8 17-20 26Z" />,
  house: <path d="M6 14h36v5h-3v23H29V29a5 5 0 0 0-10 0v13H9V19H6v-5Zm8-7h20v4H14V7Z" />,
  sun: <><circle cx="24" cy="24" r="9" /><path d="M24 4v6M24 38v6M4 24h6M38 24h6M10 10l4 4M34 34l4 4M38 10l-4 4M14 34l-4 4" {...line} /></>,
  dove: <path d="M44 13c-3 0-5 1-7 3-1-4-5-6-9-5-3 1-5 4-5 7C17 15 11 10 8 4c-3 8-1 16 5 21-3 0-6-1-9-3 1 8 8 13 16 14-3 3-7 5-12 6 16 4 31-4 32-20l4-9Zm-10 2a1.800 1.800 0 1 1 0 3.600 1.800 1.800 0 0 1 0-3.600Z" fillRule="evenodd" />,
  hide: <path d="M24 3c9 0 14 8 15 18l4 22H5l4-22C10 11 15 3 24 3Zm0 9c-5 0-8 5-8 10s3 10 8 10 8-5 8-10-3-10-8-10Zm-4 8h3v4h-3v-4Zm5 0h3v4h-3v-4Z" fillRule="evenodd" />,
  chain: <g {...line} strokeWidth={4.500}><path d="M20 28l8-8M17 21l-6 6a7 7 0 0 0 10 10l6-6M31 27l6-6A7 7 0 0 0 27 11l-6 6" /></g>,
  knock: <path d="M8 4h24v40H8V4Zm17 18a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5ZM36 14l8-4-6 9 7 2-8 4v-11Z" fillRule="evenodd" />,
  jump: <g {...line} strokeWidth={5}><path d="M24 34V9M13 19 24 8l11 11M11 42h26" /></g>,
  climb: <><path d="M4 44V30h13V18h13V6h14v38H4Z" opacity=".45" /><path d="M8 24 24 8M14 7h11v11" {...line} /></>,
  run: <><circle cx="31" cy="8" r="5" /><path d="M14 18l10-4 7 8 8 1M25 16l-5 13 9 5-3 11M19 30l-5 7H5" {...line} strokeWidth={5} /></>,
  mountain: <path d="M17 10l8 13 5-7 15 25H3L17 10Zm0 8-4 8 4-1 4 2-4-9Z" fillRule="evenodd" />,
  cloud: <path d="M14 39a10 10 0 0 1-1-20 12 12 0 0 1 22.500-2A11 11 0 0 1 35 39H14Z" />,
  tomb: <><path d="M4 42V22C4 11 11 5 20 5s16 6 16 17v2a11 11 0 0 0-7-2v-1a9 9 0 0 0-18 0v21H4Z" /><circle cx="33" cy="33" r="10" /></>,
  gate: <path d="M4 6h40v6H4V6Zm2 9h7v27H6V15Zm29 0h7v27h-7V15ZM16 42V26a8 8 0 0 1 16 0v16h-7V20h-2v22h-7Z" fillRule="evenodd" />,
  scroll: <path d="M12 5h27a5 5 0 0 1 0 10h-3v22a6 6 0 0 1-6 6H8a5 5 0 0 1 0-10h3V10a5 5 0 0 1 1-5Zm5 11v4h13v-4H17Zm0 8v4h13v-4H17Z" fillRule="evenodd" />,
  mouse: <path d="M24 3c9 0 14 7 14 16v10c0 9-5 16-14 16S10 38 10 29V19C10 10 15 3 24 3Zm-2 8v9h4v-9h-4Z" fillRule="evenodd" />,
  slow: <path d="M6 31c0-9 6-16 15-16s14 6 15 14c3-1 2-7 5-8 4-1 6 3 4 6-2 4-5 6-9 7l1 5h-6l-2-5H17l-2 5H9l1-5c-3 0-4-1-4-3Z" />,
  fast: <path d="M28 5c4 2 6 6 6 11l7 5c3 2 2 6-1 6h-6c-1 3-3 5-5 6l7 6h-8l-8-5c-5 1-8 4-10 7l-4-2c1-3 3-5 5-7-3 0-6-2-5-5 2-6 8-10 16-10l6-2c-2-3-2-6 0-10Z" />,
  log: <path d="M10 4h22l7 7v33H10V4Zm6 12v4h17v-4H16Zm0 9v4h17v-4H16Zm0 9v4h11v-4H16Z" fillRule="evenodd" />,
  low: <><rect x="6" y="28" width="9" height="14" rx="2" /><rect x="19.5" y="18" width="9" height="24" rx="2" opacity=".3" /><rect x="33" y="6" width="9" height="36" rx="2" opacity=".3" /></>,
  medium: <><rect x="6" y="28" width="9" height="14" rx="2" /><rect x="19.5" y="18" width="9" height="24" rx="2" /><rect x="33" y="6" width="9" height="36" rx="2" opacity=".3" /></>,
  high: <><rect x="6" y="28" width="9" height="14" rx="2" /><rect x="19.5" y="18" width="9" height="24" rx="2" /><rect x="33" y="6" width="9" height="36" rx="2" /></>,
  eye: <path d="M24 10c11 0 18 8 21 14-3 6-10 14-21 14S6 30 3 24c3-6 10-14 21-14Zm0 5a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 5a4 4 0 1 1 0 8 4 4 0 0 1 0-8Z" fillRule="evenodd" />,
  play: <path d="M14 7c0-2 2-3 4-2l22 16c2 1.500 2 4.500 0 6L18 43c-2 1-4 0-4-2V7Z" />,
  speaker: <><path d="M5 18h8L25 8v32L13 30H5V18Z" /><path d="M31 17c4 4 4 10 0 14M37 11c7 7 7 19 0 26" {...line} strokeWidth={3.500} /></>,
  sound: <path d="M18 8l24-5v28a7 6 0 1 1-4-5.400V13l-16 3.300V36a7 6 0 1 1-4-5.400V8Z" />,
  muted: <><path d="M18 8l24-5v28a7 6 0 1 1-4-5.400V13l-16 3.300V36a7 6 0 1 1-4-5.400V8Z" opacity=".45" /><path d="M6 6l36 36" {...line} /></>,
  lock: <path d="M14 20v-5a10 10 0 0 1 20 0v5h2a3 3 0 0 1 3 3v17a3 3 0 0 1-3 3H12a3 3 0 0 1-3-3V23a3 3 0 0 1 3-3h2Zm5 0h10v-5a5 5 0 0 0-10 0v5Z" fillRule="evenodd" />,
  home: <path d="M24 5 4 23h6v19h11V30h6v12h11V23h6L24 5Z" />,
  again: <path d="M38 14v10H28M37 23A14 14 0 1 0 36 32" {...line} strokeWidth={5} />,
  check: <path d="M8 25l11 11L40 12" {...line} strokeWidth={6} />,
};

export function Icon({ id, size }: { id: UiIcon; size?: number }) {
  return <svg className="icon" viewBox="0 0 48 48" fill="currentColor" aria-hidden="true" {...(size ? { style: { width: size, height: size } } : {})}>{ICONS[id]}</svg>;
}
