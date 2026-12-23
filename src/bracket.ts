// Tableau d'une coupe : regroupe les matchs en confrontations (aller-retour compris)
// et relie chaque confrontation à celle du tour suivant.
import type { Match, MatchSide } from './types';
import { KO_ROUNDS, hasBoth, isMainKoRound, roundInfo } from './competitions';

export type Tie = {
  key: string;
  home: MatchSide;
  away: MatchSide;
  legs: Match[];
  agg: { home: number | null; away: number | null };
  pens: { home: number; away: number } | null;
  winnerId: number | null;
  state: 'pre' | 'live' | 'done';
  date: string; // date du premier match
  lastDate: string;
};

// expected : nombre de confrontations prévues (utile pour les tours pas encore tirés au sort)
export type Round = { key: string; label: string; short: string; ties: Tie[]; expected: number };

// Un bloc du tableau : 1 ou 2 confrontations à gauche qui mènent à une confrontation à droite.
// null = confrontation pas encore connue ; lefts vide = équipe qualifiée directement.
export type Group = { lefts: (Tie | null)[]; right: Tie | null };

// Nombre habituel de confrontations par tour (pour dessiner les tours à venir).
const STANDARD: Record<string, number> = {
  'round-of-32': 16,
  'knockout-round-playoffs': 8,
  'round-of-16': 8,
  quarterfinals: 4,
  semifinals: 2,
  final: 1,
};
const FUTURE_KEYS = ['round-of-32', 'round-of-16', 'quarterfinals', 'semifinals', 'final'];

const ids = (t: Tie) => [t.home.id, t.away.id].filter((x): x is number => x != null);

function buildTie(legs: Match[]): Tie {
  const sorted = [...legs].sort((a, b) => a.utcDate.localeCompare(b.utcDate));
  const first = sorted[0];
  const home = first.homeTeam;
  const away = first.awayTeam;
  let gh: number | null = null;
  let ga: number | null = null;
  let pens: Tie['pens'] = null;
  let winnerId: number | null = null;
  for (const m of sorted) {
    const played = m.status === 'FINISHED' || m.status === 'IN_PLAY' || m.status === 'PAUSED';
    if (played) {
      const sameSide = m.homeTeam.id === home.id;
      const h = m.score.fullTime.home ?? 0;
      const a = m.score.fullTime.away ?? 0;
      gh = (gh ?? 0) + (sameSide ? h : a);
      ga = (ga ?? 0) + (sameSide ? a : h);
    }
    if (m.pens) pens = m.homeTeam.id === home.id ? m.pens : { home: m.pens.away, away: m.pens.home };
    if (m.adv) winnerId = (m.adv === 'home' ? m.homeTeam.id : m.awayTeam.id) ?? null;
  }
  const allDone = sorted.every((m) => m.status === 'FINISHED');
  const anyLive = sorted.some((m) => m.status === 'IN_PLAY' || m.status === 'PAUSED');
  // Pas d'indication « qualifié » : on déduit du score cumulé (match unique ou dernière manche jouée).
  const expectedLegs = sorted.some((m) => m.leg === 2) || sorted.length > 1 ? 2 : 1;
  if (winnerId == null && allDone && sorted.length >= expectedLegs && gh != null && ga != null) {
    if (gh !== ga) winnerId = (gh > ga ? home.id : away.id) ?? null;
    else if (pens) winnerId = (pens.home > pens.away ? home.id : away.id) ?? null;
  }
  return {
    key: sorted.map((m) => m.id).join('-'),
    home,
    away,
    legs: sorted,
    agg: { home: gh, away: ga },
    pens,
    winnerId,
    state: anyLive ? 'live' : allDone ? 'done' : 'pre',
    date: first.utcDate,
    lastDate: sorted[sorted.length - 1].utcDate,
  };
}

// Regroupe les matchs à élimination directe par tour, dans l'ordre,
// et ajoute les tours à venir (cases « À déterminer ») jusqu'à la finale.
export function buildRounds(matches: Match[], code = ''): Round[] {
  const byRound = new Map<string, Match[]>();
  for (const m of matches) {
    const k = m.roundKey;
    // Seulement les vrais tours éliminatoires (pas les groupes, ni les barrages de relégation)
    if (!k || !isMainKoRound(k)) continue;
    if (!byRound.has(k)) byRound.set(k, []);
    byRound.get(k)!.push(m);
  }
  const rounds: Round[] = [];
  for (const [key, list] of byRound) {
    // Aller et retour : même paire d'équipes dans le même tour.
    const pairs = new Map<string, Match[]>();
    for (const m of list) {
      const a = m.homeTeam.id;
      const b = m.awayTeam.id;
      const pk = a != null && b != null ? [a, b].sort((x, y) => x - y).join('v') : `m${m.id}`;
      if (!pairs.has(pk)) pairs.set(pk, []);
      pairs.get(pk)!.push(m);
    }
    const ties = [...pairs.values()].map(buildTie).sort((x, y) => x.date.localeCompare(y.date));
    const info = roundInfo(key);
    rounds.push({ key, label: info.label, short: info.short, ties, expected: ties.length });
  }
  const order = (k: string) => {
    const i = KO_ROUNDS.findIndex((r) => r.key === k);
    return i === -1 ? 99 : i;
  };
  rounds.sort((a, b) => order(a.key) - order(b.key) || a.ties[0].date.localeCompare(b.ties[0].date));

  // Tours à venir
  const last = rounds[rounds.length - 1];
  let future: string[] = [];
  if (last && last.key !== 'final') {
    const lastOrder = order(last.key);
    future = FUTURE_KEYS.filter((k) => order(k) > lastOrder);
  } else if (!last && hasBoth(code) && matches.some((m) => m.roundKey === 'league-phase' || m.roundKey === 'group-stage')) {
    // Compétition encore en phase de ligue / de groupes : squelette de la phase finale.
    future = code === 'uefa.champions' || code === 'uefa.europa' || code === 'uefa.europa.conf' ? ['knockout-round-playoffs', 'round-of-16', 'quarterfinals', 'semifinals', 'final'] : ['quarterfinals', 'semifinals', 'final'];
  }
  for (const key of future) {
    const info = roundInfo(key);
    const prev = rounds[rounds.length - 1];
    const expected = prev && STANDARD[key] > prev.expected ? Math.ceil(prev.expected / 2) : STANDARD[key];
    rounds.push({ key, label: info.label, short: info.short, ties: [], expected: Math.max(1, expected) });
  }
  return rounds;
}

// Relie le tour de gauche au tour de droite.
export function pairRounds(left: Round, right: Round | null): Group[] {
  const leftCount = Math.max(left.ties.length, left.expected);
  const rightCount = right ? Math.max(right.ties.length, right.expected) : 0;
  const halving = !!right && rightCount * 2 <= leftCount + 1 && leftCount > rightCount;

  // Tour pas encore connu : uniquement des cases « À déterminer ».
  if (left.ties.length === 0) {
    const groups: Group[] = [];
    const step = halving ? 2 : 1;
    for (let i = 0; i < leftCount; i += step) groups.push({ lefts: Array(Math.min(step, leftCount - i)).fill(null), right: null });
    return groups;
  }
  if (!right) return left.ties.map((t) => ({ lefts: [t], right: null }));
  const used = new Set<string>();
  const groups: Group[] = [];

  for (const r of right.ties) {
    const rIds = ids(r);
    const feeders = left.ties.filter((l) => !used.has(l.key) && ids(l).some((id) => rIds.includes(id))).slice(0, halving ? 2 : 1);
    feeders.forEach((f) => used.add(f.key));
    groups.push({ lefts: feeders, right: r });
  }
  // Confrontations dont on ne connaît pas encore la suite (tirage pas encore fait…)
  const rest = left.ties.filter((l) => !used.has(l.key));
  if (halving) {
    // On complète d'abord les blocs qui n'ont qu'une confrontation à gauche.
    for (const g of groups) if (g.lefts.length < 2 && rest.length) g.lefts.push(rest.shift()!);
    for (let i = 0; i < rest.length; i += 2) groups.push({ lefts: rest.slice(i, i + 2), right: null });
  } else {
    for (const l of rest) groups.push({ lefts: [l], right: null });
  }
  return groups;
}

// Tour à afficher par défaut : celui en cours (ou à venir) de ton équipe, sinon le premier non terminé.
// On montre deux tours à la fois : si c'est la finale, on affiche « Demies → Finale ».
export function defaultRoundIndex(rounds: Round[], followedIds: number[]): number {
  if (!rounds.length) return 0;
  const twoCols = (i: number) => Math.max(0, Math.min(i, rounds.length - 2));
  const mineOpen = rounds.findIndex((r) => r.ties.some((t) => t.state !== 'done' && ids(t).some((id) => followedIds.includes(id))));
  if (mineOpen !== -1) return twoCols(mineOpen);
  const open = rounds.findIndex((r) => r.ties.some((t) => t.state !== 'done'));
  if (open !== -1) return twoCols(open);
  // Tout est joué : dernier tour qui a des matchs
  for (let i = rounds.length - 1; i >= 0; i--) if (rounds[i].ties.length) return twoCols(i);
  return 0;
}
