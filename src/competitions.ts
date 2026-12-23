// Noms français des compétitions (identifiants ESPN).
// table : a un classement ; both : classement (groupes) ET phase finale en tableau.
import type { Match } from './types';

type Info = { label: string; short: string; table?: boolean; both?: boolean };

const KNOWN: Record<string, Info> = {
  'fra.1': { label: 'Ligue 1', short: 'Ligue 1', table: true },
  'fra.2': { label: 'Ligue 2', short: 'Ligue 2', table: true },
  'fra.coupe_de_france': { label: 'Coupe de France', short: 'Coupe de France' },
  'fra.super_cup': { label: 'Trophée des champions', short: 'Trophée champions' },
  'eng.1': { label: 'Premier League', short: 'Premier League', table: true },
  'eng.2': { label: 'Championship', short: 'Championship', table: true },
  'eng.fa': { label: 'FA Cup', short: 'FA Cup' },
  'eng.league_cup': { label: 'Coupe de la Ligue anglaise', short: 'League Cup' },
  'esp.1': { label: 'Liga', short: 'Liga', table: true },
  'esp.copa_del_rey': { label: 'Coupe du Roi', short: 'Coupe du Roi' },
  'esp.super_cup': { label: "Supercoupe d'Espagne", short: 'Supercoupe' },
  'ita.1': { label: 'Serie A', short: 'Serie A', table: true },
  'ita.coppa_italia': { label: "Coupe d'Italie", short: "Coupe d'Italie" },
  'ita.super_cup': { label: "Supercoupe d'Italie", short: 'Supercoupe' },
  'ger.1': { label: 'Bundesliga', short: 'Bundesliga', table: true },
  'ger.dfb_pokal': { label: "Coupe d'Allemagne", short: 'DFB-Pokal' },
  'ned.1': { label: 'Eredivisie', short: 'Eredivisie', table: true },
  'por.1': { label: 'Liga Portugal', short: 'Portugal', table: true },
  'bel.1': { label: 'Pro League belge', short: 'Belgique', table: true },
  'usa.1': { label: 'MLS', short: 'MLS', table: true },
  'ksa.1': { label: 'Saudi Pro League', short: 'Saudi League', table: true },
  'uefa.champions': { label: 'Ligue des champions', short: 'L. des champions', table: true, both: true },
  'uefa.europa': { label: 'Ligue Europa', short: 'Ligue Europa', table: true, both: true },
  'uefa.europa.conf': { label: 'Ligue Conférence', short: 'L. Conférence', table: true, both: true },
  // Autres divisions et pays
  'eng.3': { label: 'League One', short: 'League One', table: true },
  'eng.4': { label: 'League Two', short: 'League Two', table: true },
  'eng.5': { label: 'National League', short: 'National League', table: true },
  'esp.2': { label: 'Liga 2', short: 'Liga 2', table: true },
  'ita.2': { label: 'Serie B', short: 'Serie B', table: true },
  'ger.2': { label: '2. Bundesliga', short: '2. Bundesliga', table: true },
  'ned.2': { label: 'Eerste Divisie', short: 'Eerste Divisie', table: true },
  'sco.1': { label: 'Premiership écossaise', short: 'Premiership', table: true },
  'tur.1': { label: 'Süper Lig', short: 'Süper Lig', table: true },
  'gre.1': { label: 'Super League grecque', short: 'Super League', table: true },
  'sui.1': { label: 'Super League suisse', short: 'Super League', table: true },
  'aut.1': { label: 'Bundesliga autrichienne', short: 'Bundesliga AUT', table: true },
  'den.1': { label: 'Superligaen', short: 'Superligaen', table: true },
  'nor.1': { label: 'Eliteserien', short: 'Eliteserien', table: true },
  'swe.1': { label: 'Allsvenskan', short: 'Allsvenskan', table: true },
  'rus.1': { label: 'Premier League russe', short: 'Premier L. RUS', table: true },
  'rou.1': { label: 'Liga 1 roumaine', short: 'Liga 1 ROU', table: true },
  'isr.1': { label: 'Ligat HaAl', short: 'Ligat HaAl', table: true },
  'cyp.1': { label: 'Championnat de Chypre', short: 'Chypre', table: true },
  'bra.1': { label: 'Brasileirão', short: 'Brasileirão', table: true },
  'arg.1': { label: 'Liga argentine', short: 'Liga ARG', table: true },
  'mex.1': { label: 'Liga MX', short: 'Liga MX', table: true },
  'col.1': { label: 'Primera A colombienne', short: 'Primera A', table: true },
  'chi.1': { label: 'Primera División chilienne', short: 'Primera CHI', table: true },
  'uru.1': { label: 'Liga uruguayenne', short: 'Liga URU', table: true },
  'jpn.1': { label: 'J1 League', short: 'J1 League', table: true },
  'chn.1': { label: 'Super League chinoise', short: 'Super League CHN', table: true },
  'ind.1': { label: 'Indian Super League', short: 'ISL', table: true },
  'aus.1': { label: 'A-League', short: 'A-League', table: true },
  'rsa.1': { label: 'Premiership sud-africaine', short: 'Premiership RSA', table: true },
  'fifa.worldq.caf': { label: 'Qualifications Mondial (Afrique)', short: 'Qualif. Mondial', table: true },
  'fifa.worldq.conmebol': { label: 'Qualifications Mondial (Amérique du Sud)', short: 'Qualif. Mondial', table: true },
  'fifa.worldq.concacaf': { label: 'Qualifications Mondial (Amérique du Nord)', short: 'Qualif. Mondial', table: true },
  'fifa.worldq.afc': { label: 'Qualifications Mondial (Asie)', short: 'Qualif. Mondial', table: true },
  'fifa.worldq.ofc': { label: 'Qualifications Mondial (Océanie)', short: 'Qualif. Mondial', table: true },
  // Sélections nationales
  'uefa.nations': { label: 'Ligue des nations', short: 'Ligue des nations', table: true, both: true },
  'fifa.world': { label: 'Coupe du monde', short: 'Coupe du monde', table: true, both: true },
  'uefa.euro': { label: "Championnat d'Europe (Euro)", short: 'Euro', table: true, both: true },
  'uefa.euroq': { label: "Qualifications pour l'Euro", short: 'Qualif. Euro', table: true },
  'fifa.worldq.uefa': { label: 'Qualifications Coupe du monde', short: 'Qualif. Mondial', table: true },
  'fifa.friendly': { label: 'Match amical international', short: 'Amical' },
  'caf.nations': { label: "Coupe d'Afrique des nations", short: 'CAN', table: true, both: true },
  'conmebol.america': { label: 'Copa América', short: 'Copa América', table: true, both: true },
  'uefa.super_cup': { label: "Supercoupe d'Europe", short: 'Supercoupe UEFA' },
  'fifa.cwc': { label: 'Coupe du monde des clubs', short: 'Mondial clubs' },
  'fifa.intercontinental_cup': { label: 'Coupe intercontinentale FIFA', short: 'Intercontinentale' },
  'conmebol.libertadores': { label: 'Copa Libertadores', short: 'Libertadores' },
  'conmebol.sudamericana': { label: 'Copa Sudamericana', short: 'Sudamericana' },
  'uefa.champions_qual': { label: 'Qualifications Ligue des champions', short: 'Qualif. LDC' },
  'uefa.europa_qual': { label: 'Qualifications Ligue Europa', short: 'Qualif. Europa' },
  'uefa.europa.conf_qual': { label: 'Qualifications Ligue Conférence', short: 'Qualif. Conférence' },
  'caf.nations_qual': { label: "Qualifications Coupe d'Afrique", short: 'Qualif. CAN' },
  'concacaf.gold': { label: 'Gold Cup', short: 'Gold Cup', table: true, both: true },
  'afc.asian.cup': { label: "Coupe d'Asie des nations", short: "Coupe d'Asie", table: true, both: true },
  'club.friendly': { label: 'Match amical', short: 'Amical' },
};

// Compétition inconnue : « fifa.intercontinental_cup » → « Intercontinental Cup » (jamais le code brut).
function prettify(code: string): string {
  const part = code.includes('.') ? code.slice(code.indexOf('.') + 1) : code;
  return part
    .replace(/[._]/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

const isRawCode = (s: string, code: string) => !s || s === code || /^[a-z]+\.[a-z0-9_.]+$/.test(s);

// Écran « Équipes » : clubs par pays (toutes les divisions disponibles chez ESPN)…
export const CLUB_COUNTRIES: { name: string; flag: string; leagues: string[] }[] = [
  { name: 'France', flag: '🇫🇷', leagues: ['fra.1', 'fra.2'] },
  { name: 'Angleterre', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', leagues: ['eng.1', 'eng.2', 'eng.3', 'eng.4', 'eng.5'] },
  { name: 'Espagne', flag: '🇪🇸', leagues: ['esp.1', 'esp.2'] },
  { name: 'Italie', flag: '🇮🇹', leagues: ['ita.1', 'ita.2'] },
  { name: 'Allemagne', flag: '🇩🇪', leagues: ['ger.1', 'ger.2'] },
  { name: 'Portugal', flag: '🇵🇹', leagues: ['por.1'] },
  { name: 'Pays-Bas', flag: '🇳🇱', leagues: ['ned.1', 'ned.2'] },
  { name: 'Belgique', flag: '🇧🇪', leagues: ['bel.1'] },
  { name: 'Écosse', flag: '🏴󠁧󠁢󠁳󠁣󠁴󠁿', leagues: ['sco.1'] },
  { name: 'Turquie', flag: '🇹🇷', leagues: ['tur.1'] },
  { name: 'Suisse', flag: '🇨🇭', leagues: ['sui.1'] },
  { name: 'Autriche', flag: '🇦🇹', leagues: ['aut.1'] },
  { name: 'Grèce', flag: '🇬🇷', leagues: ['gre.1'] },
  { name: 'Danemark', flag: '🇩🇰', leagues: ['den.1'] },
  { name: 'Norvège', flag: '🇳🇴', leagues: ['nor.1'] },
  { name: 'Suède', flag: '🇸🇪', leagues: ['swe.1'] },
  { name: 'Roumanie', flag: '🇷🇴', leagues: ['rou.1'] },
  { name: 'Russie', flag: '🇷🇺', leagues: ['rus.1'] },
  { name: 'Israël', flag: '🇮🇱', leagues: ['isr.1'] },
  { name: 'Chypre', flag: '🇨🇾', leagues: ['cyp.1'] },
  { name: 'Arabie saoudite', flag: '🇸🇦', leagues: ['ksa.1'] },
  { name: 'États-Unis', flag: '🇺🇸', leagues: ['usa.1'] },
  { name: 'Mexique', flag: '🇲🇽', leagues: ['mex.1'] },
  { name: 'Brésil', flag: '🇧🇷', leagues: ['bra.1'] },
  { name: 'Argentine', flag: '🇦🇷', leagues: ['arg.1'] },
  { name: 'Colombie', flag: '🇨🇴', leagues: ['col.1'] },
  { name: 'Chili', flag: '🇨🇱', leagues: ['chi.1'] },
  { name: 'Uruguay', flag: '🇺🇾', leagues: ['uru.1'] },
  { name: 'Japon', flag: '🇯🇵', leagues: ['jpn.1'] },
  { name: 'Chine', flag: '🇨🇳', leagues: ['chn.1'] },
  { name: 'Inde', flag: '🇮🇳', leagues: ['ind.1'] },
  { name: 'Australie', flag: '🇦🇺', leagues: ['aus.1'] },
  { name: 'Afrique du Sud', flag: '🇿🇦', leagues: ['rsa.1'] },
];

// … et sélections nationales par continent (listes des qualifications au Mondial).
// teamLeague : compétition principale qu'on associe à ces sélections.
export const NATION_ZONES: { name: string; flag: string; list: string; teamLeague: string }[] = [
  { name: 'Europe', flag: '🇪🇺', list: 'fifa.worldq.uefa', teamLeague: 'uefa.nations' },
  { name: 'Afrique', flag: '🌍', list: 'fifa.worldq.caf', teamLeague: 'fifa.worldq.caf' },
  { name: 'Amérique du Sud', flag: '🌎', list: 'fifa.worldq.conmebol', teamLeague: 'fifa.worldq.conmebol' },
  { name: 'Amérique du Nord', flag: '🌎', list: 'fifa.worldq.concacaf', teamLeague: 'fifa.worldq.concacaf' },
  { name: 'Asie', flag: '🌏', list: 'fifa.worldq.afc', teamLeague: 'fifa.worldq.afc' },
  { name: 'Océanie', flag: '🌏', list: 'fifa.worldq.ofc', teamLeague: 'fifa.worldq.ofc' },
];

// Compétitions de sélections nationales (pour séparer Clubs / Sélections).
const NATIONAL = new Set(['uefa.nations', 'uefa.euro', 'uefa.euroq', 'fifa.world', 'fifa.friendly', 'caf.nations', 'conmebol.america']);
export function isInternational(code: string): boolean {
  return NATIONAL.has(code) || code.startsWith('fifa.worldq') || /^(uefa\.euroq|uefa\.nations|caf\.nations|conmebol\.america|concacaf\.(gold|nations)|afc\.asian)/.test(code);
}

// Vrai championnat d'une équipe, d'après ses matchs de la saison (celui où elle joue le plus).
// ESPN se trompe parfois : il range encore l'ASSE en Ligue 1 alors qu'elle joue en Ligue 2.
export function mainLeague(matches: Match[], now = Date.now()): string | null {
  const count = new Map<string, number>();
  for (const m of matches) {
    const c = m.competition.code;
    if (!c || !hasTable(c) || c.startsWith('uefa.') || isInternational(c)) continue;
    if (Math.abs(now - new Date(m.utcDate).getTime()) > 330 * 86_400_000) continue;
    count.set(c, (count.get(c) ?? 0) + 1);
  }
  let best: string | null = null;
  let most = 0;
  for (const [c, n] of count) if (n > most) [best, most] = [c, n];
  return best;
}

// Écart entre deux éditions (Coupe du monde et Euro tous les 4 ans, Ligue des nations tous les 2 ans).
const SEASON_STEP: Record<string, number> = { 'fifa.world': 4, 'uefa.euro': 4, 'fifa.cwc': 4, 'uefa.nations': 2, 'caf.nations': 2 };
export const seasonStep = (code: string) => SEASON_STEP[code] ?? 1;
// Nombre d'éditions passées consultables.
export const seasonsBack = (code: string) => (seasonStep(code) >= 4 ? 6 : 10);
// « 2026 » ou « 2026-27 » pour les saisons à cheval sur deux ans.
export function seasonLabel(year: number, split: boolean): string {
  return split ? `${year}-${String((year + 1) % 100).padStart(2, '0')}` : String(year);
}

// Équipe de jeunes ou féminine (exclue de la recherche).
export function isYouthOrWomen(league: string): boolean {
  return /\.w\.|\.w$|wworld|u1\d|u2\d|olympics/.test(league);
}

// Drapeau du pays (ou de la zone) de la compétition.
const FLAGS: Record<string, string> = {
  fra: '🇫🇷',
  esp: '🇪🇸',
  eng: '🏴󠁧󠁢󠁥󠁮󠁧󠁿',
  ita: '🇮🇹',
  ger: '🇩🇪',
  ned: '🇳🇱',
  por: '🇵🇹',
  bel: '🇧🇪',
  usa: '🇺🇸',
  ksa: '🇸🇦',
  sco: '🏴󠁧󠁢󠁳󠁣󠁴󠁿',
  tur: '🇹🇷',
  bra: '🇧🇷',
  arg: '🇦🇷',
  wal: '🏴󠁧󠁢󠁷󠁬󠁳󠁿',
  gre: '🇬🇷',
  sui: '🇨🇭',
  aut: '🇦🇹',
  den: '🇩🇰',
  nor: '🇳🇴',
  swe: '🇸🇪',
  rus: '🇷🇺',
  rou: '🇷🇴',
  isr: '🇮🇱',
  cyp: '🇨🇾',
  mex: '🇲🇽',
  col: '🇨🇴',
  chi: '🇨🇱',
  uru: '🇺🇾',
  jpn: '🇯🇵',
  chn: '🇨🇳',
  ind: '🇮🇳',
  aus: '🇦🇺',
  rsa: '🇿🇦',
  uefa: '🇪🇺',
  fifa: '🌍',
  caf: '🌍',
  conmebol: '🌎',
  concacaf: '🌎',
  afc: '🌏',
  club: '🤝',
};
export function compFlag(code: string): string {
  if (code === 'fifa.friendly') return '🤝';
  return FLAGS[code.split('.')[0]] ?? '🏆';
}

// A-t-elle à la fois un classement et un tableau final ? (Ligue des champions, Mondial…)
export function hasBoth(code: string): boolean {
  return !!KNOWN[code]?.both;
}

// Nom anglais d'ESPN → libellé français si on le connaît.
export function compLabel(code?: string | null, fallback = ''): string {
  if (!code) return fallback;
  if (KNOWN[code]) return KNOWN[code].label;
  return isRawCode(fallback, code) ? prettify(code) : fallback;
}

export function compShort(code?: string | null, fallback = ''): string {
  if (!code) return fallback;
  if (KNOWN[code]) return KNOWN[code].short;
  return isRawCode(fallback, code) ? prettify(code) : fallback;
}

// A-t-elle un classement ? (les coupes n'en ont pas)
export function hasTable(code: string): boolean {
  return !!KNOWN[code]?.table;
}

export function isFriendly(code: string): boolean {
  return code === 'club.friendly' || code === 'fifa.friendly';
}

// Couleur de chaque compétition (bande à droite des matchs, étiquettes).
const COLORS: Record<string, string> = {
  'fra.1': '#1D4ED8',
  'fra.2': '#475569',
  'fra.coupe_de_france': '#0E7490',
  'fra.super_cup': '#0891B2',
  'eng.1': '#6D28D9',
  'eng.2': '#7C3AED',
  'eng.fa': '#B91C1C',
  'eng.league_cup': '#15803D',
  'esp.1': '#EA580C',
  'esp.copa_del_rey': '#A16207',
  'esp.super_cup': '#CA8A04',
  'ita.1': '#0369A1',
  'ita.coppa_italia': '#047857',
  'ita.super_cup': '#0F766E',
  'ger.1': '#DC2626',
  'ger.dfb_pokal': '#4D7C0F',
  'ned.1': '#F97316',
  'por.1': '#BE123C',
  'bel.1': '#9F1239',
  'uefa.champions': '#1E3A8A',
  'uefa.europa': '#F59E0B',
  'uefa.europa.conf': '#059669',
  'uefa.super_cup': '#334155',
  'fifa.cwc': '#B45309',
  'fifa.intercontinental_cup': '#7E22CE',
  'uefa.nations': '#0F172A',
  'fifa.world': '#8B1538',
  'uefa.euro': '#0B3D91',
  'uefa.euroq': '#1E40AF',
  'fifa.worldq.uefa': '#9F1239',
  'fifa.friendly': '#9CA3AF',
  'club.friendly': '#9CA3AF',
};
const FALLBACK = ['#0F766E', '#9333EA', '#C2410C', '#2563EB', '#BE185D', '#4D7C0F'];

export function compColor(code: string): string {
  if (COLORS[code]) return COLORS[code];
  let h = 0;
  for (const ch of code) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return FALLBACK[Math.abs(h) % FALLBACK.length];
}

// Tours à élimination directe, dans l'ordre (identifiants ESPN).
export const KO_ROUNDS: { key: string; label: string; short: string }[] = [
  { key: 'qualifying-round', label: 'Tour préliminaire', short: 'Prélim.' },
  { key: 'first-round', label: '1er tour', short: '1er tour' },
  { key: 'second-round', label: '2e tour', short: '2e tour' },
  { key: 'third-round', label: '3e tour', short: '3e tour' },
  { key: 'fourth-round', label: '4e tour', short: '4e tour' },
  { key: 'fifth-round', label: '5e tour', short: '5e tour' },
  { key: 'round-of-64', label: '32es de finale', short: '32es' },
  { key: 'round-of-32', label: '16es de finale', short: '16es' },
  { key: 'knockout-round-playoffs', label: 'Barrages', short: 'Barrages' },
  { key: 'round-of-16', label: '8es de finale', short: '8es' },
  { key: 'quarterfinals', label: 'Quarts de finale', short: 'Quarts' },
  { key: 'semifinals', label: 'Demi-finales', short: 'Demies' },
  { key: 'final', label: 'Finale', short: 'Finale' },
];

// Autres tours, affichés comme nom de tour mais hors du tableau principal.
const OTHER_ROUNDS: Record<string, string> = {
  '3rd-place-match': 'Match pour la 3e place',
  'promotionrelegation-playoffs': 'Barrages montée / relégation',
  'playoff-round': 'Barrages',
  playoffs: 'Barrages',
  'relegation-playoffs': 'Barrages de relégation',
  'promotion-playoffs': 'Barrages de montée',
};

export const isMainKoRound = (key: string) => KO_ROUNDS.some((r) => r.key === key);

export function roundInfo(key: string) {
  const main = KO_ROUNDS.find((r) => r.key === key);
  if (main) return main;
  let label = OTHER_ROUNDS[key];
  if (!label) {
    // Inconnu : on traduit les mots courants (« playoff » → « barrages »…)
    label = key
      .replace(/-/g, ' ')
      .replace(/playoffs?/g, 'barrages')
      .replace(/qualifying/g, 'qualifications')
      .replace(/relegation/g, 'relégation')
      .replace(/promotion/g, 'montée')
      .replace(/round/g, 'tour');
    label = label.charAt(0).toUpperCase() + label.slice(1);
  }
  return { key, label, short: label };
}
