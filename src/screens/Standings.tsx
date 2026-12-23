// Classements : uniquement les compétitions où jouent tes équipes (championnats + Europe).
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View, StyleSheet } from 'react-native';
import { useStore } from '../store';
import { ApiError, currentSeason, standings, teamMatches, type SeasonInfo } from '../api';
import { C, F } from '../theme';
import { compColor, compFlag, compLabel, compShort, hasBoth, hasTable, isFriendly, isInternational, mainLeague, seasonLabel, seasonStep, seasonsBack } from '../competitions';
import type { Standing, StandingRow, TeamLite } from '../types';
import { Chip, Crest, Rise, ScreenHeader } from '../ui';
import { ordinal, teamName } from '../format';
import { Bracket } from './Bracket';

// Compétitions à classement des équipes suivies, championnat de l'équipe de cœur en premier.
function useMyCompetitions() {
  const { followed, heartTeam } = useStore();
  // codes : compétitions vues dans leurs matchs ; leagues : vrai championnat de chaque équipe
  const [fromMatches, setFromMatches] = useState<{ codes: string[]; leagues: Record<number, string> }>({ codes: [], leagues: {} });
  const ids = followed.map((t) => t.id).join(',');
  useEffect(() => {
    let alive = true;
    Promise.allSettled(followed.map((t) => teamMatches(t.id))).then((rs) => {
      if (!alive) return;
      const codes: string[] = [];
      const leagues: Record<number, string> = {};
      rs.forEach((r, i) => {
        if (r.status !== 'fulfilled') return;
        for (const m of r.value.data.matches) codes.push(m.competition.code);
        const ml = mainLeague(r.value.data.matches);
        if (ml) leagues[followed[i].id] = ml;
      });
      setFromMatches({ codes, leagues });
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids]);
  return useMemo(() => {
    const leagueOf = (t: TeamLite | null) => (t ? (fromMatches.leagues[t.id] ?? t.league) : undefined);
    const leagues = [leagueOf(heartTeam), ...followed.map(leagueOf)].filter((c): c is string => !!c);
    const usable = fromMatches.codes.filter((c) => c && !isFriendly(c));
    const domestic = usable.filter((c) => !c.startsWith('uefa.') && hasTable(c));
    const europe = usable.filter((c) => c.startsWith('uefa.'));
    const cups = usable.filter((c) => !c.startsWith('uefa.') && !hasTable(c));
    // Championnats, puis Europe, puis coupes nationales
    return [...new Set([...leagues.filter(hasTable), ...domestic, ...europe, ...cups])];
  }, [followed, heartTeam, fromMatches]);
}

export function StandingsScreen() {
  const { followed, heart, openTeam, isFollowed, setTab, heartTeam, tap } = useStore();
  const allComps = useMyCompetitions();
  // Clubs / Sélections : deux listes séparées
  const clubComps = allComps.filter((c) => !isInternational(c));
  // Une sélection suivie → Coupe du monde toujours dispo (+ Euro si sélection européenne)
  const nations = followed.filter((t) => t.league && isInternational(t.league));
  // Européenne : d'après sa compétition enregistrée OU ses matchs (Ligue des nations, qualifs Europe…)
  const uefaNational = (c: string) => c.startsWith('uefa.nations') || c.startsWith('uefa.euro') || c === 'fifa.worldq.uefa';
  const european = nations.some((t) => t.league!.startsWith('uefa.') || t.league === 'fifa.worldq.uefa') || allComps.some(uefaNational);
  // Coupe du monde et Euro en tête (bien visibles), puis le reste
  const big = [...(nations.length || allComps.includes('fifa.world') ? ['fifa.world'] : []), ...(european ? ['uefa.euro'] : [])];
  const natComps = [...new Set([...big, ...allComps.filter(isInternational)])];
  const [kind, setKind] = useState<'clubs' | 'nations'>(heartTeam?.league && isInternational(heartTeam.league) ? 'nations' : 'clubs');
  const effKind = kind === 'clubs' ? (clubComps.length ? 'clubs' : 'nations') : natComps.length ? 'nations' : 'clubs';
  const comps = effKind === 'clubs' ? clubComps : natComps;
  const [picked, setPicked] = useState<string | null>(null);
  const code = picked && comps.includes(picked) ? picked : comps[0];
  const [data, setData] = useState<Standing[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stale, setStale] = useState(false);
  const [view, setView] = useState<'table' | 'bracket'>('table');
  const [refreshKey, setRefreshKey] = useState(0);
  const isEurope = !!code && hasBoth(code); // classement + phase finale
  const showBracket = !!code && (!hasTable(code) || (isEurope && view === 'bracket'));

  // Édition / saison : en cours par défaut, flèches pour remonter le temps
  const [cur, setCur] = useState<{ code: string; info: SeasonInfo } | null>(null);
  const [seasonPick, setSeasonPick] = useState<{ code: string; year: number } | null>(null);
  useEffect(() => {
    if (!code) return;
    let alive = true;
    currentSeason(code)
      .then((r) => alive && setCur({ code, info: r.data }))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [code]);
  const curInfo = code && cur?.code === code ? cur.info : null;
  const chosen = code && seasonPick?.code === code ? seasonPick.year : undefined; // undefined = saison en cours
  const shownYear = chosen ?? curInfo?.year;
  const step = code ? seasonStep(code) : 1;
  const minYear = curInfo ? curInfo.year - step * seasonsBack(code!) : 0;
  const goSeason = (d: number) => {
    if (!code || !curInfo || shownYear == null) return;
    tap();
    const y = shownYear + d * step;
    setSeasonPick(y >= curInfo.year ? null : { code, year: y });
  };

  // Si on change de compétition pendant un chargement, l'ancienne réponse est ignorée.
  const seq = useRef(0);
  const load = useCallback(
    async (force = false) => {
      const my = ++seq.current;
      if (!code || !hasTable(code)) return;
      setLoading(true);
      setError(null);
      try {
        const r = await standings(code, force, chosen);
        if (my !== seq.current) return;
        setData(r.data.standings);
        setStale(r.stale);
      } catch (e) {
        if (my !== seq.current) return;
        setData(null);
        setError(e instanceof ApiError ? e.message : 'Erreur de chargement.');
      } finally {
        if (my === seq.current) setLoading(false);
      }
    },
    [code, chosen],
  );

  useEffect(() => {
    setData(null);
    load(false);
  }, [load]);

  const rows = (data ?? []).flatMap((s) => s.table);
  const mine = rows.filter((r) => isFollowed(r.team.id));
  const sub = !showBracket && mine.length ? mine.map((r) => `${teamName(r.team)} ${ordinal(r.position)}`).join(' · ') : code ? compLabel(code) : '';
  const zones = [...new Map(rows.filter((r) => r.zone).map((r) => [r.zone!.label, r.zone!])).values()];

  if (followed.length === 0 || allComps.length === 0) {
    return (
      <ScrollView style={{ flex: 1 }}>
        <ScreenHeader title="Classements" sub="Les compétitions de tes équipes" />
        <View style={[styles.card, { padding: 20, marginTop: 16, gap: 12, alignItems: 'flex-start' }]}>
          <Text style={{ fontFamily: F.semi, fontSize: 15, color: C.soft }}>
            {followed.length === 0 ? 'Suis au moins une équipe pour voir ses classements.' : 'Chargement des compétitions de tes équipes…'}
          </Text>
          {followed.length === 0 && (
            <Pressable onPress={() => setTab('teams')} accessibilityRole="button" style={{ minHeight: 44, paddingHorizontal: 18, borderRadius: 22, justifyContent: 'center', backgroundColor: heart.bg }}>
              <Text style={{ fontFamily: F.bold, fontSize: 14, color: heart.ink }}>Choisir mes équipes</Text>
            </Pressable>
          )}
        </View>
      </ScrollView>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{ paddingBottom: 24 }}
      refreshControl={<RefreshControl refreshing={!showBracket && loading && data != null} onRefresh={() => (showBracket ? setRefreshKey((k) => k + 1) : load(true))} />}
    >
      <ScreenHeader title="Classements" sub={sub} />
      {clubComps.length > 0 && natComps.length > 0 && (
        <View accessibilityRole="tablist" style={styles.segment}>
          {(['clubs', 'nations'] as const).map((k) => {
            const on = effKind === k;
            return (
              <Pressable
                key={k}
                onPress={() => {
                  setKind(k);
                  setPicked(null);
                  setView('table');
                }}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                style={{ flex: 1, minHeight: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? C.surface : 'transparent' }}
              >
                <Text style={{ fontFamily: F.bold, fontSize: 14, color: on ? C.ink : C.soft }}>{k === 'clubs' ? 'Clubs' : 'Sélections'}</Text>
              </Pressable>
            );
          })}
        </View>
      )}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4 }}>
        {comps.map((c) => (
          <Chip
            key={c}
            label={compShort(c)}
            a11y={compLabel(c)}
            color={compColor(c)}
            flag={compFlag(c)}
            on={c === code}
            onPress={() => {
              setPicked(c);
              setView('table');
            }}
          />
        ))}
      </ScrollView>

      {code && shownYear != null && curInfo && (
        <View style={[styles.card, styles.row, { marginTop: 10, paddingHorizontal: 4, paddingVertical: 4 }]}>
          <SeasonArrow dir="prev" disabled={shownYear - step < minYear} onPress={() => goSeason(-1)} />
          <View style={{ flex: 1, alignItems: 'center' }} accessible accessibilityLabel={`${compLabel(code)} ${seasonLabel(shownYear, curInfo.split)}`}>
            <Text style={{ fontFamily: F.cond, fontSize: 22, color: C.ink }} numberOfLines={1} adjustsFontSizeToFit>
              {compShort(code)} <Text style={{ color: compColor(code) }}>{seasonLabel(shownYear, curInfo.split)}</Text>
            </Text>
            <Text style={{ fontFamily: F.semi, fontSize: 12, color: C.muted }}>
              {chosen == null ? (step > 1 ? 'Édition en cours' : 'Saison en cours') : step > 1 ? 'Édition passée' : 'Saison passée'}
            </Text>
          </View>
          <SeasonArrow dir="next" disabled={chosen == null} onPress={() => goSeason(1)} />
        </View>
      )}

      {isEurope && (
        <View accessibilityRole="tablist" style={styles.segment}>
          {(['table', 'bracket'] as const).map((v) => {
            const on = view === v;
            return (
              <Pressable
                key={v}
                onPress={() => setView(v)}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                style={{ flex: 1, minHeight: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? C.surface : 'transparent' }}
              >
                <Text style={{ fontFamily: F.bold, fontSize: 14, color: on ? C.ink : C.soft }}>{v === 'table' ? 'Classement' : 'Phase finale'}</Text>
              </Pressable>
            );
          })}
        </View>
      )}

      {showBracket && code ? (
        <Bracket code={code} refreshKey={refreshKey} season={chosen} />
      ) : (
        renderTable()
      )}
    </ScrollView>
  );

  // Tableau de classement (fonction simple, pas un composant : évite de tout redessiner).
  function renderTable() {
    return (
      <>
      {loading && !data && <ActivityIndicator style={{ marginTop: 32 }} color={C.ink} />}
      {error && (
        <View style={[styles.card, { padding: 16, marginTop: 12 }]}>
          <Text style={{ fontFamily: F.semi, fontSize: 14, color: C.ink }}>{error}</Text>
        </View>
      )}
      {data && rows.length === 0 && !error && (
        <View style={[styles.card, { padding: 16, marginTop: 12 }]}>
          <Text style={{ fontFamily: F.semi, fontSize: 14, color: C.soft }}>{chosen != null ? 'Pas de classement disponible pour cette édition.' : 'Pas de classement disponible pour cette compétition.'}</Text>
        </View>
      )}
      {stale && <Text style={[styles.note, { marginTop: 10 }]}>Hors connexion : dernier classement enregistré.</Text>}

      {(data ?? []).map((s, si) => (
        <View key={`${s.name}-${si}`} style={{ marginTop: 10 }}>
          {(data?.length ?? 0) > 1 && <Text style={styles.groupTitle}>{groupFr(s.name)}</Text>}
          <View style={styles.card}>
            <View style={[styles.row, { paddingVertical: 8, paddingLeft: 18, paddingRight: 14 }]}>
              <Text style={[styles.head, { width: 30 }]}>#</Text>
              <Text style={[styles.head, { flex: 1, marginLeft: 36 }]}>Équipe</Text>
              <Text style={[styles.head, { width: 30, textAlign: 'right' }]}>J</Text>
              <Text style={[styles.head, { width: 42, textAlign: 'right' }]}>Diff</Text>
              <Text style={[styles.head, { width: 42, textAlign: 'right' }]}>Pts</Text>
            </View>
            {s.table.map((r, i) => (
              <Rise key={r.team.id} delay={Math.min(i, 12) * 30}>
                <Row r={r} mine={isFollowed(r.team.id)} tint={heart.tint} onPress={() => openTeam(followed.find((t) => t.id === r.team.id) ?? r.team)} />
              </Rise>
            ))}
          </View>
        </View>
      ))}

      {zones.length > 0 && (
        <View style={{ marginTop: 12, marginHorizontal: 20, gap: 6 }}>
          {zones.map((z) => (
            <View key={z.label} style={[styles.row, { gap: 8 }]}>
              <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: z.color }} />
              <Text style={{ fontFamily: F.regular, fontSize: 13, color: C.soft }}>{zoneFr(z.label)}</Text>
            </View>
          ))}
        </View>
      )}
      <Text style={[styles.note, { marginTop: 10 }]}>Touche une équipe pour voir sa fiche.</Text>
      </>
    );
  }
}

const groupFr = (name: string) =>
  name
    .replace(/^.* - (?=group\b)/i, '') // « UEFA EURO 2016 - GROUP A » → « GROUP A »
    .replace(/^group\b/i, 'Groupe')
    .replace(/^League Phase$/, 'Phase de ligue');

// Libellés avec plusieurs cas (« A: Qualifies for QFs; B-D: Promotion playoffs ») : traduction mot à mot.
const PHRASES: [RegExp, string][] = [
  [/Qualifies for QFs/gi, 'Qualifié pour les quarts'],
  [/Qualifies for round of 16/gi, 'Qualifié pour les 8es'],
  [/Qualifies for/gi, 'Qualifié pour'],
  [/Promotion playoffs/gi, 'barrages de montée'],
  [/Relegation playoffs/gi, 'barrages de relégation'],
  [/Relegation or playoffs/gi, 'relégation ou barrages'],
  [/Relegation/gi, 'relégation'],
  [/Promotion/gi, 'montée'],
  [/Playoffs?/gi, 'barrages'],
  [/Eliminated/gi, 'éliminé'],
  [/; /g, ' · '],
];

// Traduction des zones les plus courantes.
function zoneFr(label: string): string {
  if (label.includes(':')) return PHRASES.reduce((s, [re, fr]) => s.replace(re, fr), label);
  const k = label.toLowerCase();
  if (k.includes('champions league qualifying') || k.includes('champions league qualification')) return 'Qualification Ligue des champions';
  if (k.includes('champions league')) return 'Ligue des champions';
  if (k.includes('europa league qualifying')) return 'Qualification Ligue Europa';
  if (k.includes('europa league')) return 'Ligue Europa';
  if (k.includes('conference league')) return 'Ligue Conférence';
  if (k.includes('relegation playoff')) return 'Barrage de relégation';
  if (k.includes('relegation')) return 'Relégation';
  if (k.includes('promotion playoff')) return 'Barrage de promotion';
  if (k.includes('promotion')) return 'Promotion';
  if (k.includes('round of 16')) return 'Qualifié pour les 8es de finale';
  if (k.includes('unseeded')) return 'Barrages (non tête de série)';
  if (k.includes('seeded')) return 'Barrages (tête de série)';
  if (k.includes('knockout') || k.includes('playoff')) return 'Barrages';
  if (k.includes('eliminated')) return 'Éliminé';
  const out = PHRASES.reduce((s, [re, fr]) => s.replace(re, fr), label);
  return out.charAt(0).toUpperCase() + out.slice(1);
}

function SeasonArrow({ dir, disabled, onPress }: { dir: 'prev' | 'next'; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={dir === 'prev' ? 'Édition précédente' : 'Édition suivante'}
      accessibilityState={{ disabled }}
      hitSlop={6}
      style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? C.line : 'transparent', opacity: disabled ? 0.25 : 1 })}
    >
      <Text style={{ fontFamily: F.cond, fontSize: 28, color: C.ink, marginTop: -2 }}>{dir === 'prev' ? '‹' : '›'}</Text>
    </Pressable>
  );
}

function Row({ r, mine, tint, onPress }: { r: StandingRow; mine: boolean; tint: string; onPress: () => void }) {
  const gd = r.goalDifference > 0 ? `+${r.goalDifference}` : String(r.goalDifference);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${ordinal(r.position)}, ${r.team.name}, ${r.points} points, différence ${gd}${r.zone ? ', ' + zoneFr(r.zone.label) : ''}${mine ? ', équipe suivie' : ''}`}
      style={({ pressed }) => [styles.row, { gap: 10, paddingVertical: 10, paddingRight: 14, paddingLeft: 0, borderTopWidth: 1, borderTopColor: C.line, backgroundColor: pressed ? '#F3F4F6' : mine ? tint : C.surface }]}
    >
      <View style={{ width: 4, alignSelf: 'stretch', backgroundColor: r.zone?.color ?? 'transparent' }} />
      <Text style={{ width: 24, fontFamily: F.cond, fontSize: 20, color: C.ink }}>{r.position}</Text>
      <Crest team={r.team} size={26} />
      <Text style={{ flex: 1, fontFamily: mine ? F.bold : F.semi, fontSize: 15, color: C.ink }} numberOfLines={1}>
        {teamName(r.team)}
      </Text>
      <Text style={{ width: 30, textAlign: 'right', fontFamily: F.regular, fontSize: 14, color: C.soft }}>{r.playedGames}</Text>
      <Text style={{ width: 42, textAlign: 'right', fontFamily: F.regular, fontSize: 14, color: C.soft }}>{gd}</Text>
      <Text style={{ width: 42, textAlign: 'right', fontFamily: F.cond, fontSize: 24, color: C.ink }}>{r.points}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  card: { marginHorizontal: 16, borderRadius: 20, backgroundColor: C.surface, overflow: 'hidden' },
  head: { fontFamily: F.semi, fontSize: 12, color: C.muted },
  groupTitle: { marginHorizontal: 20, marginBottom: 6, marginTop: 8, fontFamily: F.cond, fontSize: 18, color: C.ink, textTransform: 'uppercase' },
  note: { marginHorizontal: 20, fontFamily: F.regular, fontSize: 12, color: C.muted },
  segment: { flexDirection: 'row', gap: 4, marginHorizontal: 16, marginTop: 10, padding: 4, borderRadius: 14, backgroundColor: C.line },
});
