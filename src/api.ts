// Données foot depuis l'API publique d'ESPN (gratuite, sans clé) :
// toutes les compétitions (championnats, coupes, Europe, amicaux) et scores en direct.
// Chaque réponse est mise en cache (mémoire + téléphone) : l'app reste
// consultable sans réseau avec les dernières données.
import Storage from 'expo-sqlite/kv-store';
import type { Match, MatchSide, MatchStatus, Standing, StandingRow, TeamDetail, TeamLite } from './types';
import { compLabel, isYouthOrWomen, roundInfo } from './competitions';

const SITE = 'https://site.api.espn.com/apis/site/v2/sports/soccer';
const V2 = 'https://site.api.espn.com/apis/v2/sports/soccer';

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export type Result<T> = { data: T; stale: boolean; at: number };

const TIMEOUT_MS = 15_000; // réseau trop lent : on abandonne (et on garde la copie en cache)

async function request(url: string): Promise<any> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(url, { signal: ctrl.signal });
  } catch {
    throw new ApiError(0, ctrl.signal.aborted ? 'Le réseau est trop lent, réessaie.' : 'Pas de connexion internet.');
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) throw new ApiError(res.status, res.status === 404 ? 'Données introuvables.' : `Le serveur ne répond pas (${res.status}).`);
  try {
    return await res.json();
  } catch {
    throw new ApiError(res.status, 'Réponse illisible du serveur.');
  }
}

// ---------- cache ----------
type Entry = { at: number; data: unknown };
const mem = new Map<string, Entry>();
const inflight = new Map<string, Promise<Result<unknown>>>();
const CACHE_VERSION = 'espn3:'; // à changer si le format des données change (espn3 : horaire « à confirmer »)
const CACHE_MAX_AGE = 21 * 24 * 3_600_000; // au-delà, une copie enregistrée est effacée

async function readCache(key: string, persist: boolean): Promise<Entry | null> {
  const m = mem.get(key);
  if (m || !persist) return m ?? null;
  try {
    const raw = await Storage.getItem(CACHE_VERSION + key);
    if (!raw) return null;
    const e = JSON.parse(raw) as Entry;
    mem.set(key, e);
    return e;
  } catch {
    return null;
  }
}

function writeCache(key: string, data: unknown, persist: boolean) {
  const e = { at: Date.now(), data };
  mem.set(key, e);
  if (persist) Storage.setItem(CACHE_VERSION + key, JSON.stringify(e)).catch(() => {});
}

// Lit le cache s'il est assez récent, sinon exécute load().
// En cas d'échec, renvoie la dernière copie connue (stale = true).
// persist = false : copie gardée en mémoire seulement (ex. recherches, inutile de les stocker).
async function memo<T>(key: string, ttlMs: number, load: () => Promise<T>, force = false, persist = true): Promise<Result<T>> {
  const hit = await readCache(key, persist);
  if (hit && !force && Date.now() - hit.at < ttlMs) return { data: hit.data as T, stale: false, at: hit.at };
  const pending = inflight.get(key);
  if (pending) return pending as Promise<Result<T>>;
  const p = (async () => {
    try {
      const data = await load();
      writeCache(key, data, persist);
      return { data, stale: false, at: Date.now() };
    } catch (e) {
      if (hit) return { data: hit.data as T, stale: true, at: hit.at };
      throw e;
    } finally {
      inflight.delete(key);
    }
  })();
  inflight.set(key, p as Promise<Result<unknown>>);
  return p;
}

function cached<T>(url: string, ttlMs: number, convert: (raw: any) => T, force = false, persist = true): Promise<Result<T>> {
  return memo(url, ttlMs, async () => convert(await request(url)), force, persist);
}

// Ménage au démarrage : copies trop vieilles, anciens formats de cache, anciens rappels.
export async function pruneCache() {
  try {
    const keys = await Storage.getAllKeys();
    const drop = keys.filter((k) => (/^espn\d*:/.test(k) && !k.startsWith(CACHE_VERSION)) || k === 'v2.reminders');
    const mine = keys.filter((k) => k.startsWith(CACHE_VERSION));
    const now = Date.now();
    for (const [k, v] of await Storage.multiGet(mine)) {
      try {
        if (!v || now - (JSON.parse(v) as Entry).at > CACHE_MAX_AGE) drop.push(k);
      } catch {
        drop.push(k);
      }
    }
    if (drop.length) await Storage.multiRemove(drop);
  } catch {
    // pas grave : on réessaiera au prochain lancement
  }
}

// ---------- conversion ESPN → app ----------
const hex = (c?: string | null) => (c && /^#?[0-9a-f]{6}$/i.test(c) ? '#' + c.replace('#', '').toUpperCase() : undefined);
export const logoUrl = (id: number | string) => `https://a.espncdn.com/i/teamlogos/soccer/500/${id}.png`;

function toTeam(t: any, league?: string): TeamLite {
  const id = Number(t.id);
  return {
    id,
    name: t.displayName ?? t.name ?? '',
    shortName: t.shortDisplayName ?? t.displayName ?? '',
    tla: t.abbreviation ?? '',
    crest: t.logo ?? t.logos?.[0]?.href ?? logoUrl(id),
    color: hex(t.color),
    alt: hex(t.alternateColor),
    league,
  };
}

function toSide(c: any): MatchSide {
  const t = c?.team;
  if (!t) return { id: null, name: null, shortName: null, tla: null, crest: null };
  const id = Number(t.id);
  return {
    id,
    name: t.displayName ?? null,
    shortName: t.shortDisplayName ?? t.displayName ?? null,
    tla: t.abbreviation ?? null,
    crest: t.logo ?? t.logos?.[0]?.href ?? logoUrl(id),
    color: hex(t.color),
  };
}

function toStatus(st: any): MatchStatus {
  const name: string = st?.type?.name ?? '';
  const state: string = st?.type?.state ?? 'pre';
  if (name.includes('POSTPONED')) return 'POSTPONED';
  if (name.includes('CANCELED') || name.includes('CANCELLED')) return 'CANCELLED';
  if (name.includes('SUSPENDED') || name.includes('ABANDONED') || name.includes('DELAYED')) return 'SUSPENDED';
  if (state === 'in') return name.includes('HALFTIME') ? 'PAUSED' : 'IN_PLAY';
  if (state === 'post') return 'FINISHED';
  return 'SCHEDULED';
}

// Identifiant du tour : « Round of 16 » / « Rd of 16 » / « round-of-16 » → "round-of-16".
// En championnat, ESPN met le nom de la saison (« 2026-27 LALIGA ») : pas de tour.
function toRoundKey(e: any): string {
  for (const raw of [e.seasonType?.name, e.season?.slug]) {
    if (!raw || typeof raw !== 'string') continue;
    const k = raw
      .toLowerCase()
      .replace(/^rd /, 'round ')
      .replace(/ rd /, ' round ')
      .replace(/quarter-finals/, 'quarterfinals')
      .replace(/semi-finals/, 'semifinals')
      .replace(/\s+/g, '-');
    if (/\d{4}/.test(k) || k.includes('regular-season')) continue;
    return k;
  }
  return '';
}

function roundLabelFr(key: string): string {
  if (!key) return '';
  if (key === 'league-phase') return 'Phase de ligue';
  if (key === 'group-stage') return 'Phase de groupes';
  return roundInfo(key).label;
}

function scoreOf(c: any): number | null {
  const s = c?.score;
  if (s == null) return null;
  const v = typeof s === 'object' ? (s.value ?? s.displayValue) : s;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export function toMatch(e: any, slugHint?: string): Match {
  const comp = e.competitions?.[0] ?? {};
  const cs: any[] = comp.competitors ?? [];
  const home = cs.find((c) => c.homeAway === 'home') ?? cs[0];
  const away = cs.find((c) => c.homeAway === 'away') ?? cs[1];
  const status = toStatus(comp.status ?? e.status);
  const played = status === 'FINISHED' || status === 'IN_PLAY' || status === 'PAUSED';
  const h = played ? scoreOf(home) : null;
  const a = played ? scoreOf(away) : null;
  let winner: Match['score']['winner'] = null;
  if (status === 'FINISHED') winner = home?.winner ? 'HOME_TEAM' : away?.winner ? 'AWAY_TEAM' : 'DRAW';
  const slug: string = e.league?.slug ?? slugHint ?? '';
  const clock = (comp.status ?? e.status)?.displayClock;
  const roundKey = toRoundKey(e);
  const ph = home?.shootoutScore;
  const pa = away?.shootoutScore;
  return {
    id: Number(e.id),
    utcDate: e.date ?? comp.date ?? '',
    // Horaire pas encore fixé : ESPN met une heure fictive (souvent 20:00 UTC)
    timeTbd: e.timeValid === false || comp.timeValid === false,
    status,
    minute: status === 'IN_PLAY' && clock ? String(clock) : null,
    round: roundLabelFr(roundKey),
    roundKey,
    leg: typeof comp.leg?.value === 'number' ? comp.leg.value : null,
    adv: home?.advance ? 'home' : away?.advance ? 'away' : null,
    pens: ph != null && pa != null ? { home: Number(ph), away: Number(pa) } : null,
    competition: { code: slug, name: compLabel(slug, e.league?.shortName ?? e.league?.name ?? '') },
    homeTeam: toSide(home),
    awayTeam: toSide(away),
    score: { winner, fullTime: { home: h, away: a } },
  };
}

// ---------- appels ----------
const MIN = 60_000;
const DAY = 24 * 60 * MIN;

// Recherche d'équipes sur tout ESPN (tous pays, toutes divisions, sélections).
// On écarte les équipes féminines et de jeunes pour éviter les doublons (« France U21 »…).
export function searchTeams(query: string) {
  const q = query.trim().toLowerCase();
  const url = `https://site.web.api.espn.com/apis/common/v3/search?query=${encodeURIComponent(q)}&limit=40&type=team&sport=soccer`;
  return cached(
    url,
    DAY,
    (raw): { teams: TeamLite[] } => ({
      teams: ((raw.items ?? []) as any[])
        .filter((it) => it.sport === 'soccer' && it.type === 'team' && !isYouthOrWomen(it.defaultLeagueSlug ?? it.league ?? ''))
        .map((it) => toTeam({ ...it, logo: it.logos?.[0]?.href }, it.defaultLeagueSlug ?? it.league)),
    }),
    false,
    false, // en mémoire seulement : chaque frappe ferait sinon une entrée de plus sur le téléphone
  );
}

export const teamsUrl = (league: string) => `${SITE}/${league}/teams`;
export function leagueTeams(league: string, force = false) {
  return cached(teamsUrl(league), 7 * DAY, (raw) => ({ teams: ((raw.sports?.[0]?.leagues?.[0]?.teams ?? []) as any[]).map((x) => toTeam(x.team, league)) }), force);
}

// Tous les matchs d'une équipe, toutes compétitions : à venir + déjà joués.
export const fixturesUrl = (id: number) => `${SITE}/all/teams/${id}/schedule?fixture=true`;
export const resultsUrl = (id: number) => `${SITE}/all/teams/${id}/schedule`;
const convertSchedule = (raw: any) => ({ matches: ((raw.events ?? []) as any[]).map((e) => toMatch(e)) });

// Si une des deux listes échoue, on affiche quand même l'autre (marquée « pas à jour »).
export async function teamMatches(id: number, force = false): Promise<Result<{ matches: Match[] }>> {
  const [fx, rs] = await Promise.allSettled([cached(fixturesUrl(id), 10 * MIN, convertSchedule, force), cached(resultsUrl(id), 30 * MIN, convertSchedule, force)]);
  if (fx.status === 'rejected' && rs.status === 'rejected') throw fx.reason;
  const parts = [rs, fx].filter((p): p is PromiseFulfilledResult<Result<{ matches: Match[] }>> => p.status === 'fulfilled').map((p) => p.value);
  const byId = new Map<number, Match>();
  for (const p of parts) for (const m of p.data.matches) byId.set(m.id, m); // calendrier après résultats : il l'emporte
  const matches = [...byId.values()].sort((x, y) => x.utcDate.localeCompare(y.utcDate));
  const partial = parts.length < 2;
  return { data: { matches }, stale: partial || parts.some((p) => p.stale), at: Math.min(...parts.map((p) => p.at)) };
}

// Matchs du jour d'une compétition, avec le score en direct.
export function scoreboard(league: string, force = false) {
  return cached(`${SITE}/${league}/scoreboard`, 20_000, (raw) => ({ matches: ((raw.events ?? []) as any[]).map((e) => toMatch(e, league)) }), force);
}

// Saison en cours d'une compétition : année + « à cheval sur deux ans » (2026-27) ou non (2026).
export type SeasonInfo = { year: number; split: boolean };
export function currentSeason(league: string, force = false) {
  return memo(
    `season:${league}`,
    DAY,
    async (): Promise<SeasonInfo> => {
      const base = await request(`${SITE}/${league}/scoreboard`);
      const s = base.leagues?.[0]?.season;
      return { year: Number(s?.year) || new Date().getFullYear(), split: /\d{4}-\d{2}/.test(String(s?.displayName ?? '')) };
    },
    force,
  );
}

// Tous les matchs d'une coupe sur une saison (en cours par défaut) pour le tableau des tours.
export function cupMatches(league: string, force = false, seasonYear?: number) {
  return memo(
    `cup:${league}:${seasonYear ?? 'now'}`,
    seasonYear != null && seasonYear < new Date().getFullYear() - 1 ? 7 * DAY : 10 * MIN,
    async () => {
      // Une saison est à cheval sur 2 années (ex. 2026-27) : on lit les deux,
      // puis on garde les matchs de la saison voulue (ESPN indique l'année de saison de chaque match).
      let startYear: number;
      let endYear: number;
      if (seasonYear == null) {
        const base = await request(`${SITE}/${league}/scoreboard`);
        const season = base.leagues?.[0]?.season;
        seasonYear = season?.year;
        startYear = season?.startDate ? new Date(season.startDate).getUTCFullYear() : new Date().getUTCFullYear() - 1;
        endYear = Math.max(startYear + 1, season?.endDate ? new Date(season.endDate).getUTCFullYear() : startYear + 1);
      } else {
        startYear = seasonYear;
        endYear = seasonYear + 1;
      }
      const years: number[] = [];
      for (let y = startYear; y <= endYear; y++) years.push(y);
      const pages = await Promise.all(years.map((y) => request(`${SITE}/${league}/scoreboard?dates=${y}&limit=500`)));
      const byId = new Map<number, Match>();
      for (const p of pages)
        for (const e of (p.events ?? []) as any[]) {
          if (seasonYear != null && e.season?.year != null && e.season.year !== seasonYear) continue;
          byId.set(Number(e.id), toMatch(e, league));
        }
      return { matches: [...byId.values()].sort((a, b) => a.utcDate.localeCompare(b.utcDate)) };
    },
    force,
  );
}

export const standingsUrl = (league: string) => `${V2}/${league}/standings`;
function stat(entry: any, name: string): number {
  const s = (entry.stats ?? []).find((x: any) => x.name === name);
  return Number(s?.value ?? 0) || 0;
}
export function standings(league: string, force = false, seasonYear?: number) {
  const past = seasonYear != null && seasonYear < new Date().getFullYear() - 1;
  return cached(
    standingsUrl(league) + (seasonYear != null ? `?season=${seasonYear}` : ''),
    past ? 7 * DAY : 15 * MIN,
    (raw): { standings: Standing[] } => {
      const groups: any[] = raw.children ?? [];
      return {
        standings: groups.map((g) => ({
          name: g.name ?? '',
          table: ((g.standings?.entries ?? []) as any[])
            .map(
              (en): StandingRow => ({
                position: stat(en, 'rank'),
                team: toTeam(en.team, league),
                playedGames: stat(en, 'gamesPlayed'),
                won: stat(en, 'wins'),
                draw: stat(en, 'ties'),
                lost: stat(en, 'losses'),
                points: stat(en, 'points'),
                goalDifference: stat(en, 'pointDifferential'),
                zone: en.note?.color ? { color: en.note.color, label: en.note.description ?? '' } : null,
              }),
            )
            .sort((x, y) => x.position - y.position),
        })),
      };
    },
    force,
  );
}

export function teamDetail(id: number, force = false) {
  return cached(
    `${SITE}/all/teams/${id}`,
    DAY,
    (raw): TeamDetail => {
      const t = raw.team ?? {};
      return {
        id: Number(t.id),
        name: t.displayName ?? '',
        color: hex(t.color),
        alt: hex(t.alternateColor),
        league: t.defaultLeague?.slug,
        record: t.recordSummary,
        standingSummary: t.standingSummary,
      };
    },
    force,
  );
}
