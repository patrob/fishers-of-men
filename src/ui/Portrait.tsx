import type { Look } from '../data/disciples';

/** A flat bust drawn from the same `look` the 3D character uses. */
export function Portrait({ look }: { look: Look }) {
  const long = look.hairStyle === 'long';
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <path d="M12 100c0-26 15-37 38-37s38 11 38 37Z" fill={look.robe} />
      {look.mantle && <path d="M58 63c20 2 30 14 30 37H64C66 84 54 76 40 64c6-1 12-1 18-1Z" fill={look.mantle} />}
      {long && <path d="M27 38c0 22 2 34 8 38h30c6-4 8-16 8-38Z" fill={look.hair} />}
      <rect x="42" y="54" width="16" height="15" rx="6" fill={look.skin} />
      <ellipse cx="50" cy="40" rx="20" ry="23" fill={look.skin} />
      {look.beard && <path d="M30 42c1 20 9 29 20 29s19-9 20-29c-4 8-10 8-20 8s-16 0-20-8Z" fill={look.hair} />}
      {look.beard && <path d="M43 54q7 5 14 0" stroke={look.skin} strokeWidth="3" strokeLinecap="round" fill="none" />}
      {!look.beard && <path d="M43 53q7 5 14 0" stroke="#5a3527" strokeWidth="2.500" strokeLinecap="round" fill="none" />}
      <path d="M28 40c-2-18 8-27 22-27s24 9 22 27c-5-4-6-11-10-14-8 4-18 4-25 0-4 4-4 10-9 14Z" fill={look.hairStyle === 'cloth' ? look.cloth : look.hair} />
      {look.hairStyle === 'cloth' && <path d="M28 38c-3 14-3 26-6 33l10 1c-1-10-1-20 1-32Zm44 0c3 14 3 26 6 33l-10 1c1-10 1-20-1-32Z" fill={look.cloth} />}
      <circle cx="42" cy="40" r="2.600" fill="#2a1c16" /><circle cx="58" cy="40" r="2.600" fill="#2a1c16" />
    </svg>
  );
}
