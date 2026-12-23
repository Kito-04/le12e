// Couleurs des clubs : celles d'ESPN, corrigées à la main pour les grands clubs
// (ESPN donne parfois du blanc, illisible en fond de bandeau).

type ColorSource = { id: number | null; name?: string | null; color?: string; alt?: string };

// [couleur principale, couleur secondaire] par nom de club (en minuscules)
const OVERRIDES: Record<string, [string, string]> = {
  'paris saint-germain': ['#004170', '#DA291C'],
  marseille: ['#2FAEE0', '#FFFFFF'],
  lyon: ['#1B3B8B', '#DA291C'],
  lille: ['#C8102E', '#1B2A55'],
  'as monaco': ['#E30613', '#FFFFFF'],
  lens: ['#FFD100', '#E30613'],
  nice: ['#C8102E', '#111111'],
  'stade rennais': ['#E2001A', '#111111'],
  arsenal: ['#EF0107', '#FFFFFF'],
  chelsea: ['#034694', '#FFFFFF'],
  liverpool: ['#C8102E', '#00B2A9'],
  'manchester city': ['#6CABDD', '#1C2C5B'],
  'manchester united': ['#DA291C', '#FBE122'],
  'tottenham hotspur': ['#132257', '#FFFFFF'],
  'newcastle united': ['#241F20', '#FFFFFF'],
  'real madrid': ['#00529F', '#FEBE10'],
  barcelona: ['#A50044', '#004D98'],
  'atlético madrid': ['#CB3524', '#272E61'],
  'internazionale': ['#010E80', '#111111'],
  'ac milan': ['#FB090B', '#111111'],
  juventus: ['#111111', '#FFFFFF'],
  napoli: ['#12A0D7', '#FFFFFF'],
  'as roma': ['#8E1F2F', '#F0BC42'],
  'bayern munich': ['#DC052D', '#FFFFFF'],
  'borussia dortmund': ['#FDE100', '#111111'],
  'bayer leverkusen': ['#E32221', '#111111'],
};

const PALETTE = ['#1D4ED8', '#B91C1C', '#15803D', '#7C3AED', '#C2410C', '#0F766E', '#BE185D', '#334155'];

// Trop clair pour un fond de bandeau (blanc, crème…).
const tooLight = (c: string) => lum(c) > 0.8;

export function teamColors(t: ColorSource | null | undefined): { primary: string; secondary: string } {
  if (!t) return { primary: '#111827', secondary: '#FFFFFF' };
  const o = t.name ? OVERRIDES[t.name.toLowerCase()] : undefined;
  if (o) return { primary: o[0], secondary: o[1] };
  const cands = [t.color, t.alt].filter((c): c is string => !!c && !tooLight(c));
  if (cands.length) return { primary: cands[0], secondary: t.color && t.color !== cands[0] ? t.color : (t.alt ?? '#FFFFFF') };
  return { primary: PALETTE[Math.abs(t.id ?? 0) % PALETTE.length], secondary: '#FFFFFF' };
}

function rgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

function lum(hex: string): number {
  const [r, g, b] = rgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

// Texte lisible (blanc ou presque noir) sur une couleur de fond.
export function onColor(bg: string): string {
  return contrast(bg, '#FFFFFF') >= contrast(bg, '#111827') ? '#FFFFFF' : '#111827';
}

// Mélange deux couleurs : t = 0 → a, t = 1 → b.
export function mix(a: string, b: string, t: number): string {
  const A = rgb(a);
  const B = rgb(b);
  const out = A.map((v, i) => Math.round(v + (B[i] - v) * t));
  return '#' + out.map((v) => v.toString(16).padStart(2, '0')).join('');
}

// Texte secondaire sur fond coloré, en gardant un contraste ≥ 4,5.
export function softOn(bg: string): string {
  const ink = onColor(bg);
  for (const t of [0.3, 0.22, 0.15, 0.08, 0]) {
    const c = mix(ink, bg, t);
    if (contrast(c, bg) >= 4.5) return c;
  }
  return ink;
}
