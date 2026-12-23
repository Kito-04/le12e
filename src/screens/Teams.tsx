// Choix des équipes suivies et de l'équipe de cœur.
// Clubs (par pays, toutes divisions) ou Sélections (par continent) + recherche sur toutes les équipes.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View, StyleSheet } from 'react-native';
import { useStore } from '../store';
import { ApiError, leagueTeams, searchTeams } from '../api';
import { C, F } from '../theme';
import { CLUB_COUNTRIES, NATION_ZONES, compColor, compFlag, compLabel } from '../competitions';
import type { TeamLite } from '../types';
import { Chip, Crest, H2, HeartIcon, Pop, Rise, ScreenHeader, SearchIcon, Switch } from '../ui';
import { englishCountry, teamName } from '../format';

type Kind = 'clubs' | 'nations';
type Section = { code: string; title: string; flag: string; teams: TeamLite[] };

function norm(s: string) {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function TeamsScreen() {
  const { followed, heart, tap } = useStore();
  const [kind, setKind] = useState<Kind>('clubs');
  const [country, setCountry] = useState(CLUB_COUNTRIES[0].name);
  const [zone, setZone] = useState(NATION_ZONES[0].name);
  const [sections, setSections] = useState<Section[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<TeamLite[] | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const seq = useRef(0);

  // Listes du pays (toutes ses divisions) ou du continent choisi
  const load = useCallback(async () => {
    const my = ++seq.current; // si on change de pays pendant le chargement, l'ancienne réponse est ignorée
    const show = (s: Section[]) => my === seq.current && setSections(s);
    setLoading(true);
    setError(null);
    setSections(null);
    try {
      if (kind === 'clubs') {
        const c = CLUB_COUNTRIES.find((x) => x.name === country) ?? CLUB_COUNTRIES[0];
        const rs = await Promise.allSettled(c.leagues.map((l) => leagueTeams(l)));
        const out: Section[] = [];
        rs.forEach((r, i) => {
          if (r.status === 'fulfilled' && r.value.data.teams.length) {
            const code = c.leagues[i];
            out.push({ code, title: compLabel(code), flag: compFlag(code), teams: [...r.value.data.teams].sort((a, b) => teamName(a).localeCompare(teamName(b), 'fr')) });
          }
        });
        if (!out.length) throw new ApiError(0, 'Impossible de charger les équipes de ce pays.');
        show(out);
      } else {
        const z = NATION_ZONES.find((x) => x.name === zone) ?? NATION_ZONES[0];
        const r = await leagueTeams(z.list);
        const teams = r.data.teams.map((t) => ({ ...t, league: z.teamLeague })).sort((a, b) => teamName(a).localeCompare(teamName(b), 'fr'));
        show([{ code: z.list, title: `Sélections · ${z.name}`, flag: z.flag, teams }]);
      }
    } catch (e) {
      if (my === seq.current) setError(e instanceof ApiError ? e.message : 'Erreur de chargement.');
    } finally {
      if (my === seq.current) setLoading(false);
    }
  }, [kind, country, zone]);

  useEffect(() => {
    load();
  }, [load]);

  // Recherche sur toutes les équipes ESPN (après une courte pause de frappe)
  const q = query.trim();
  useEffect(() => {
    if (q.length < 2) {
      setFound(null);
      setSearchError(null);
      setSearching(false);
      return;
    }
    setSearching(true);
    let alive = true;
    const id = setTimeout(async () => {
      try {
        const en = englishCountry(q);
        const [a, b] = await Promise.all([searchTeams(q), en ? searchTeams(en).catch(() => null) : null]);
        // Résultats directs, puis le pays traduit (ex. « maroc » → Maroc), sans doublons
        const all = [...a.data.teams, ...(b?.data.teams ?? [])];
        if (alive) {
          setFound(all.filter((t, i) => all.findIndex((x) => x.id === t.id) === i));
          setSearchError(null);
        }
      } catch (e) {
        if (alive) {
          setFound(null);
          setSearchError(e instanceof ApiError ? `Recherche impossible : ${e.message.charAt(0).toLowerCase()}${e.message.slice(1)}` : 'Recherche impossible pour le moment.');
        }
      } finally {
        if (alive) setSearching(false);
      }
    }, 350);
    return () => {
      alive = false;
      clearTimeout(id);
    };
  }, [q]);

  const nq = norm(q);
  const shownFollowed = q.length >= 2 ? followed.filter((t) => norm(teamName(t)).includes(nq) || norm(t.name).includes(nq)) : followed;

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
      <ScreenHeader title="Mes équipes" sub="Le cœur = ton équipe principale, ses couleurs habillent l'app." />

      {/* Recherche sur toutes les équipes */}
      <View style={{ paddingHorizontal: 16, paddingTop: 14 }}>
        <View style={styles.search}>
          <SearchIcon color={C.muted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Rechercher un club ou un pays (ex. Saint-Étienne)"
            placeholderTextColor={C.muted}
            accessibilityLabel="Rechercher une équipe dans tous les pays"
            autoCorrect={false}
            clearButtonMode="while-editing"
            returnKeyType="search"
            style={{ flex: 1, height: 44, fontFamily: F.regular, fontSize: 15, color: C.ink }}
          />
          {searching && <ActivityIndicator color={C.muted} />}
        </View>
      </View>

      {shownFollowed.length > 0 && (
        <View style={{ paddingTop: 18, paddingHorizontal: 16 }}>
          <H2>
            Suivies <Text style={styles.count}>{followed.length}</Text>
          </H2>
          <View style={styles.card}>
            {shownFollowed.map((t, i) => (
              <TeamLine key={t.id} t={t} first={i === 0} sub={t.league ? `${compFlag(t.league)} ${compLabel(t.league)}` : undefined} />
            ))}
          </View>
        </View>
      )}

      {q.length >= 2 ? (
        // ---------- Résultats de recherche ----------
        <View style={{ paddingTop: 18, paddingHorizontal: 16 }}>
          <H2>Résultats</H2>
          {found && found.length > 0 && (
            <View style={styles.card}>
              {found.map((t, i) => (
                <TeamLine key={t.id} t={t} first={i === 0} sub={t.league ? `${compFlag(t.league)} ${compLabel(t.league)}` : undefined} />
              ))}
            </View>
          )}
          {found && found.length === 0 && !searching && <Text style={styles.empty}>Aucune équipe trouvée pour « {q} ».</Text>}
          {searchError && !searching && <Text style={styles.empty}>{searchError}</Text>}
        </View>
      ) : (
        <>
          {/* ---------- Clubs ou Sélections ---------- */}
          <View accessibilityRole="tablist" style={styles.segment}>
            {(['clubs', 'nations'] as const).map((k) => {
              const on = kind === k;
              return (
                <Pressable
                  key={k}
                  onPress={() => {
                    tap();
                    setKind(k);
                  }}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: on }}
                  style={[styles.segBtn, on && { backgroundColor: C.surface }]}
                >
                  <Text style={{ fontFamily: F.bold, fontSize: 14, color: on ? C.ink : C.soft }}>{k === 'clubs' ? 'Clubs' : 'Sélections'}</Text>
                </Pressable>
              );
            })}
          </View>

          {/* ---------- Pays ou continents ---------- */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingTop: 12 }}>
            {kind === 'clubs'
              ? CLUB_COUNTRIES.map((c) => <Chip key={c.name} label={c.name} flag={c.flag} color={compColor(c.leagues[0])} on={c.name === country} onPress={() => setCountry(c.name)} />)
              : NATION_ZONES.map((z) => <Chip key={z.name} label={z.name} flag={z.flag} color={heart.bg} on={z.name === zone} onPress={() => setZone(z.name)} />)}
          </ScrollView>

          {loading && <ActivityIndicator style={{ marginVertical: 24 }} color={C.ink} />}
          {error && (
            <View style={[styles.card, { padding: 16, gap: 6, marginHorizontal: 16, marginTop: 12 }]}>
              <Text style={{ fontFamily: F.semi, fontSize: 14, color: C.ink }}>{error}</Text>
              <Pressable onPress={load} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }}>
                <Text style={{ fontFamily: F.bold, fontSize: 14, color: C.ink, textDecorationLine: 'underline' }}>Réessayer</Text>
              </Pressable>
            </View>
          )}

          {(sections ?? []).map((s) => (
            <View key={s.code} style={{ paddingTop: 16, paddingHorizontal: 16 }}>
              <View style={[styles.row, { gap: 8, marginBottom: 8, marginHorizontal: 4 }]}>
                <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: compColor(s.code) }} />
                <Text style={styles.secTitle}>
                  {s.flag} {s.title}
                </Text>
                <Text style={styles.count}>{s.teams.length} équipes</Text>
              </View>
              <View style={styles.card}>
                {s.teams.map((t, i) => (
                  <Rise key={t.id} delay={Math.min(i, 10) * 25}>
                    <TeamLine t={t} first={i === 0} />
                  </Rise>
                ))}
              </View>
            </View>
          ))}
        </>
      )}

      <Text style={{ marginTop: 20, marginHorizontal: 20, fontFamily: F.regular, fontSize: 12, color: C.muted }}>
        La recherche couvre tous les pays et toutes les divisions connues d’ESPN. Touche le nom d’une équipe pour voir sa fiche ; le cœur choisit ton équipe principale.
      </Text>
    </ScrollView>
  );
}

function TeamLine({ t, first, sub }: { t: TeamLite; first: boolean; sub?: string }) {
  const { isFollowed, toggleFollow, heartId, setHeart, heart, openTeam } = useStore();
  const on = isFollowed(t.id);
  const isHeart = heartId === t.id;
  return (
    <View style={[styles.row, { gap: 4, paddingVertical: 6, paddingLeft: 14, paddingRight: 8, borderTopWidth: first ? 0 : 1, borderTopColor: C.line }]}>
      <Pressable onPress={() => openTeam(t)} accessibilityRole="button" accessibilityLabel={`Fiche de ${teamName(t)}`} style={[styles.row, { flex: 1, gap: 10, minHeight: 44 }]}>
        <Crest team={t} size={30} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: F.semi, fontSize: 16, color: C.ink }} numberOfLines={1}>
            {teamName(t)}
          </Text>
          {sub && (
            <Text style={{ fontFamily: F.regular, fontSize: 12, color: C.muted }} numberOfLines={1}>
              {sub}
            </Text>
          )}
        </View>
      </Pressable>
      <Pressable
        onPress={() => setHeart(t)}
        accessibilityRole="button"
        accessibilityLabel={`Équipe de cœur : ${teamName(t)}`}
        accessibilityState={{ selected: isHeart }}
        style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
      >
        <Pop trigger={isHeart}>
          <HeartIcon color={isHeart ? C.heart : C.muted} filled={isHeart} />
        </Pop>
      </Pressable>
      <Switch on={on} onPress={() => toggleFollow(t)} label={`Suivre ${teamName(t)}`} color={heart.bg === '#FFFFFF' ? C.win : heart.bg} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  card: { borderRadius: 20, backgroundColor: C.surface, overflow: 'hidden' },
  count: { fontFamily: F.semi, fontSize: 13, color: C.muted, textTransform: 'none' },
  secTitle: { flexShrink: 1, fontFamily: F.cond, fontSize: 20, color: C.ink, textTransform: 'uppercase' },
  empty: { marginHorizontal: 4, fontFamily: F.regular, fontSize: 15, color: C.soft },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 48, paddingHorizontal: 14, borderRadius: 24, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line },
  segment: { flexDirection: 'row', gap: 4, marginHorizontal: 16, marginTop: 16, padding: 4, borderRadius: 14, backgroundColor: C.line },
  segBtn: { flex: 1, minHeight: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
});
