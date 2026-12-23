// Matchs des équipes suivies (toutes compétitions) : chargement, direct et détection des buts.
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, AppState } from 'react-native';
import * as Haptics from 'expo-haptics';
import { ApiError, scoreboard, teamMatches } from './api';
import type { Match, TeamLite } from './types';
import { isLive, isUpcoming, teamName } from './format';
import { isInternational, mainLeague } from './competitions';

export type Goal = { matchId: number; side: 'home' | 'away'; text: string; n: number };

const LIVE_REFRESH_MS = 30_000;

// now : heure courante (fournie par l'écran, qui la rafraîchit) ;
// onPatch : pour corriger les infos des équipes suivies (vrai championnat).
export function useMatches(followed: TeamLite[], now: number, onPatch?: (patch: Record<number, Partial<TeamLite>>) => void) {
  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stale, setStale] = useState(false);
  const [goal, setGoal] = useState<Goal | null>(null);
  const scores = useRef(new Map<number, [number, number]>());
  const goalTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Dernière version connue de chaque match + date de la donnée :
  // une copie plus ancienne (cache du calendrier) n'écrase jamais un score en direct plus récent.
  const fresh = useRef(new Map<number, { m: Match; at: number }>());
  const seq = useRef(0);
  const ids = followed.map((t) => t.id).join(',');

  const offer = (m: Match, at: number) => {
    const cur = fresh.current.get(m.id);
    if (!cur || at >= cur.at) fresh.current.set(m.id, { m, at });
  };

  const apply = useCallback(
    () => {
      const followedIds = new Set(followed.map((t) => t.id));
      const sorted = [...fresh.current.values()]
        .map((x) => x.m)
        .filter((m) => followedIds.has(m.homeTeam.id ?? -1) || followedIds.has(m.awayTeam.id ?? -1))
        .sort((a, b) => a.utcDate.localeCompare(b.utcDate));

      // Détection d'un but : le score d'un match en direct a augmenté.
      for (const m of sorted) {
        const h = m.score.fullTime.home ?? 0;
        const a = m.score.fullTime.away ?? 0;
        const before = scores.current.get(m.id);
        if (before && isLive(m) && (h > before[0] || a > before[1])) {
          const side = h > before[0] ? 'home' : 'away';
          const team = side === 'home' ? m.homeTeam : m.awayTeam;
          const text = `BUT ! ${teamName(team)}`;
          setGoal((g) => ({ matchId: m.id, side, text, n: (g?.n ?? 0) + 1 }));
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
          AccessibilityInfo.announceForAccessibility(`${text}, ${teamName(m.homeTeam)} ${h}, ${teamName(m.awayTeam)} ${a}`);
          if (goalTimer.current) clearTimeout(goalTimer.current);
          goalTimer.current = setTimeout(() => setGoal(null), 6000);
        }
        scores.current.set(m.id, [h, a]);
      }
      setMatches(sorted);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ids],
  );

  const load = useCallback(
    async (force = false) => {
      const my = ++seq.current;
      if (followed.length === 0) {
        apply();
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const results = await Promise.allSettled(followed.map((t) => teamMatches(t.id, force)));
        if (my !== seq.current) return; // un chargement plus récent a été lancé entre-temps
        let anyStale = false;
        let any = false;
        let firstError: string | null = null;
        const patch: Record<number, Partial<TeamLite>> = {};
        results.forEach((r, i) => {
          if (r.status === 'fulfilled') {
            any = true;
            for (const m of r.value.data.matches) offer(m, r.value.at);
            anyStale = anyStale || r.value.stale;
            // Vrai championnat de l'équipe (ESPN range parfois une équipe dans la mauvaise division)
            const t = followed[i];
            const ml = mainLeague(r.value.data.matches);
            if (ml && ml !== t.league && !isInternational(t.league ?? '')) patch[t.id] = { league: ml };
          } else if (!firstError) {
            firstError = r.reason instanceof ApiError ? r.reason.message : 'Erreur de chargement.';
          }
        });
        apply();
        setStale(anyStale);
        if (firstError && !any) setError(firstError);
        if (onPatch && Object.keys(patch).length) onPatch(patch);
      } finally {
        if (my === seq.current) setLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ids, apply],
  );

  useEffect(() => {
    load(false);
  }, [load]);

  // Pendant un match (ou dans les 15 min avant), on relit le direct toutes les 30 s.
  const hotLeagues = [
    ...new Set(
      matches
        .filter((m) => isLive(m) || (isUpcoming(m) && !m.timeTbd && Math.abs(new Date(m.utcDate).getTime() - now) < 15 * 60_000))
        .map((m) => m.competition.code)
        .filter(Boolean),
    ),
  ].join(',');
  useEffect(() => {
    if (!hotLeagues) return;
    const refreshLive = async () => {
      const results = await Promise.allSettled(hotLeagues.split(',').map((l) => scoreboard(l, true)));
      for (const r of results) {
        if (r.status !== 'fulfilled') continue;
        for (const m of r.value.data.matches) {
          const old = fresh.current.get(m.id)?.m;
          // on garde nos libellés (compétition, tour) : le direct ne les donne pas toujours
          if (old) offer({ ...m, round: m.round || old.round, competition: old.competition }, r.value.at);
        }
      }
      apply(); // apply détecte aussi les buts
    };
    refreshLive();
    const id = setInterval(refreshLive, LIVE_REFRESH_MS);
    return () => clearInterval(id);
  }, [hotLeagues, apply]);

  // Retour dans l'app : on recharge (le cache évite les appels inutiles).
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') load(false);
    });
    return () => sub.remove();
  }, [load]);

  useEffect(
    () => () => {
      if (goalTimer.current) clearTimeout(goalTimer.current);
    },
    [],
  );

  return { matches, loading, error, stale, goal, refresh: () => load(true) };
}
