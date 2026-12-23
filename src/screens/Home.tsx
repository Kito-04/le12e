// Accueil : bandeau compact (équipe de cœur + prochain match), direct, prochains matchs par date, derniers résultats.
import React, { useEffect, useMemo, useState } from 'react';
import { Animated, Pressable, RefreshControl, ScrollView, Text, View, StyleSheet, useAnimatedValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useKeepAwake } from 'expo-keep-awake';
import { useStore } from '../store';
import { useMatches, type Goal } from '../useMatches';
import { C, F } from '../theme';
import { teamColors, onColor } from '../colors';
import { compColor, compFlag, compShort } from '../competitions';
import type { Match, MatchSide, TeamLite } from '../types';
import { countdown, dayKey, dayLabel, isFinished, isLive, isUpcoming, kickoffTime, liveMinute, liveProgress, statusLabel, teamName, whenLabel } from '../format';
import { Crest, H2, Jersey, Pop, PulseDot, Rise, Wordmark, useAnimatedColor } from '../ui';

function useNow(everyMs: number) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), everyMs);
    return () => clearInterval(id);
  }, [everyMs]);
  return now;
}

function KeepAwake() {
  useKeepAwake();
  return null;
}

// Couleur d'une équipe d'un match (on connaît mieux celles qu'on suit).
function sideColor(side: MatchSide, followed: TeamLite[]): string {
  const f = followed.find((t) => t.id === side.id);
  return teamColors(f ?? { id: side.id, name: side.name, color: side.color }).primary;
}

// Équipe affichable depuis un match (pour ouvrir sa fiche).
function asTeam(side: MatchSide, followed: TeamLite[]): TeamLite | null {
  if (!side.id) return null;
  const f = followed.find((t) => t.id === side.id);
  return f ?? { id: side.id, name: side.name ?? '', shortName: side.shortName ?? side.name ?? '', tla: side.tla ?? '', crest: side.crest ?? '', color: side.color };
}

const compAndRound = (m: Match) => [m.competition.name, m.round].filter(Boolean).join(' · ');

export function HomeScreen({ onReplayIntro }: { onReplayIntro: () => void }) {
  const { followed, heartTeam, heart, openTeam, setHeart, setTab, reduceMotion, tap, patchTeams } = useStore();
  const insets = useSafeAreaInsets();
  const now = useNow(30_000);
  const { matches, loading, error, stale, goal, refresh } = useMatches(followed, now.getTime(), patchTeams);
  const heroBg = useAnimatedColor(heart.bg, reduceMotion);
  const [only, setOnly] = useState<number | null>(null); // filtre : une seule équipe
  const onlyTeam = followed.find((t) => t.id === only) ?? null;

  const ofTeam = (m: Match, id: number) => m.homeTeam.id === id || m.awayTeam.id === id;
  const ofHeart = (m: Match) => !!heartTeam && ofTeam(m, heartTeam.id);
  const shown = onlyTeam ? matches.filter((m) => ofTeam(m, onlyTeam.id)) : matches;

  const live = shown.filter(isLive);
  const upcoming = shown.filter((m) => isUpcoming(m) || m.status === 'POSTPONED');
  const results = shown.filter(isFinished).reverse().slice(0, 8);
  const heartLive = matches.filter(isLive).find(ofHeart);
  const heartNext = matches.find((m) => ofHeart(m) && m.status === 'SCHEDULED');

  const groups = useMemo(() => {
    const out: { key: string; label: string; items: Match[] }[] = [];
    for (const m of upcoming.slice(0, 40)) {
      const d = new Date(m.utcDate);
      const key = dayKey(d);
      let g = out.find((x) => x.key === key);
      if (!g) {
        g = { key, label: dayLabel(d, now), items: [] };
        out.push(g);
      }
      g.items.push(m);
    }
    return out;
  }, [upcoming, now]);

  const open = (s: MatchSide) => {
    const t = asTeam(s, followed);
    if (t) openTeam(t);
  };

  const featured = heartLive ?? heartNext;
  const cd = heartNext && !heartLive ? countdown(new Date(heartNext.utcDate), now, heartNext.timeTbd) : null;

  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{ paddingBottom: 24 }}
      refreshControl={<RefreshControl refreshing={loading && matches.length > 0} onRefresh={refresh} />}
    >
      {live.length > 0 && <KeepAwake />}

      {/* ---------- Bandeau compact ---------- */}
      <Animated.View style={[styles.hero, { paddingTop: insets.top + 6, backgroundColor: heroBg }]}>
        <View style={[styles.row, { gap: 10 }]}>
          <Pressable onPress={onReplayIntro} accessibilityRole="button" accessibilityLabel="Le 12e, revoir l'animation d'accueil" style={[styles.row, { gap: 6, minHeight: 44 }]}>
            <Jersey size={28} color={heart.ink} number={heart.bg} />
            <Wordmark color={heart.ink} size={22} />
          </Pressable>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={{ gap: 6, paddingLeft: 4, flexGrow: 1, justifyContent: 'flex-end' }}>
            {followed.map((t) => {
              const on = t.id === heartTeam?.id;
              return (
                <Pressable
                  key={t.id}
                  onPress={() => (on ? openTeam(t) : setHeart(t))}
                  accessibilityRole="button"
                  accessibilityLabel={on ? `${teamName(t)}, équipe de cœur. Voir la fiche` : `Faire de ${teamName(t)} l'équipe de cœur`}
                  style={[styles.heartPick, { borderColor: on ? heart.ink : 'transparent' }]}
                >
                  <Pop trigger={on}>
                    <Crest team={t} size={24} />
                  </Pop>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {featured ? (
          <View style={[styles.next, { backgroundColor: 'rgba(255,255,255,0.14)' }]}>
            <View style={[styles.row, { justifyContent: 'space-between' }]}>
              <Text style={{ fontFamily: F.semi, fontSize: 12, color: heart.soft, flexShrink: 1 }} numberOfLines={1}>
                {heartLive ? 'En ce moment' : 'Prochain match'} · {compAndRound(featured)}
              </Text>
              {heartLive ? (
                <View style={[styles.row, styles.cdPill, { backgroundColor: '#FFFFFF' }]}>
                  <PulseDot />
                  <Text style={{ fontFamily: F.bold, fontSize: 12, color: C.live }}>{liveMinute(heartLive, now.getTime())}</Text>
                </View>
              ) : (
                cd && (
                  <View accessible accessibilityLabel={cd.aria} style={[styles.cdPill, { backgroundColor: heart.ink }]}>
                    <Text style={{ fontFamily: F.bold, fontSize: 12, color: heart.bg }}>{cd.short}</Text>
                  </View>
                )
              )}
            </View>
            <View style={[styles.row, { gap: 10, marginTop: 8 }]}>
              <Pressable onPress={() => open(featured.homeTeam)} accessibilityRole="button" accessibilityLabel={`Fiche ${teamName(featured.homeTeam)}`} style={styles.crestBtn}>
                <Crest team={featured.homeTeam} size={30} />
              </Pressable>
              <View style={{ flex: 1, alignItems: 'center' }}>
                <Text style={[styles.nextTitle, { color: heart.ink }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                  {teamName(featured.homeTeam)} {heartLive ? `${heartLive.score.fullTime.home ?? 0} – ${heartLive.score.fullTime.away ?? 0}` : '–'} {teamName(featured.awayTeam)}
                </Text>
                <Text style={{ fontFamily: F.regular, fontSize: 13, color: heart.soft }} numberOfLines={1}>
                  {whenLabel(new Date(featured.utcDate), now, featured.timeTbd && !heartLive)}
                </Text>
              </View>
              <Pressable onPress={() => open(featured.awayTeam)} accessibilityRole="button" accessibilityLabel={`Fiche ${teamName(featured.awayTeam)}`} style={styles.crestBtn}>
                <Crest team={featured.awayTeam} size={30} />
              </Pressable>
            </View>
          </View>
        ) : heartTeam ? (
          <Text style={{ fontFamily: F.semi, fontSize: 13, color: heart.soft, marginTop: 6 }}>
            {loading ? 'Chargement des matchs…' : `Pas de match de ${teamName(heartTeam)} au programme pour l'instant.`}
          </Text>
        ) : (
          <View style={[styles.row, { gap: 12, marginTop: 6, justifyContent: 'space-between' }]}>
            <Text style={{ flex: 1, fontFamily: F.semi, fontSize: 14, color: heart.soft }}>Choisis ton équipe de cœur : l’app prendra ses couleurs.</Text>
            <Pressable onPress={() => setTab('teams')} accessibilityRole="button" style={[styles.cta, { backgroundColor: heart.ink }]}>
              <Text style={{ fontFamily: F.bold, fontSize: 14, color: heart.bg }}>Choisir</Text>
            </Pressable>
          </View>
        )}
      </Animated.View>

      {/* ---------- Messages d'état ---------- */}
      {error && (
        <View style={[styles.card, styles.notice]}>
          <Text style={{ fontFamily: F.semi, fontSize: 14, color: C.ink }}>{error}</Text>
          <Pressable onPress={refresh} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }}>
            <Text style={{ fontFamily: F.bold, fontSize: 14, color: C.ink, textDecorationLine: 'underline' }}>Réessayer</Text>
          </Pressable>
        </View>
      )}
      {stale && !error && (
        <View style={[styles.card, styles.notice]}>
          <Text style={{ fontFamily: F.semi, fontSize: 13, color: C.soft }}>Hors connexion : dernières données enregistrées.</Text>
        </View>
      )}

      {/* ---------- Filtre par équipe ---------- */}
      {followed.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingTop: 14 }}>
          {[null, ...followed].map((t) => {
            const on = (t?.id ?? null) === (onlyTeam?.id ?? null);
            return (
              <Pressable
                key={t?.id ?? 'all'}
                onPress={() => {
                  tap();
                  setOnly(t?.id ?? null);
                }}
                accessibilityRole="button"
                accessibilityLabel={t ? `Afficher seulement les matchs de ${teamName(t)}` : 'Afficher toutes mes équipes'}
                accessibilityState={{ selected: on }}
                style={[styles.filter, { backgroundColor: on ? heart.bg : C.surface, borderColor: on ? heart.bg : C.line }]}
              >
                {t && <Crest team={t} size={20} />}
                <Text style={{ fontFamily: F.bold, fontSize: 14, color: on ? heart.ink : C.ink }}>{t ? teamName(t) : 'Toutes'}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      )}

      {/* ---------- Direct ---------- */}
      {live.map((m) => (
        <LiveCard key={m.id} m={m} goal={goal?.matchId === m.id ? goal : null} followed={followed} now={now.getTime()} onOpen={open} />
      ))}

      {/* ---------- Prochains matchs ---------- */}
      {groups.map((g, gi) => (
        <View key={g.key} style={{ paddingTop: 18, paddingHorizontal: 16 }}>
          <H2>{g.label}</H2>
          <View style={{ gap: 8 }}>
            {g.items.map((m, i) => (
              <Rise key={m.id} delay={Math.min(gi * 2 + i, 8) * 50}>
                <MatchRow m={m} followed={followed} onOpen={open} />
              </Rise>
            ))}
          </View>
        </View>
      ))}

      {followed.length > 0 && !loading && !error && upcoming.length === 0 && live.length === 0 && (
        <View style={[styles.card, { marginTop: 20, padding: 20 }]}>
          <Text style={{ fontFamily: F.semi, fontSize: 15, color: C.soft }}>Aucun match au programme pour {onlyTeam ? teamName(onlyTeam) : 'tes équipes'}.</Text>
        </View>
      )}

      {/* ---------- Derniers résultats ---------- */}
      {results.length > 0 && (
        <View style={{ paddingTop: 24, paddingHorizontal: 16 }}>
          <H2>Derniers résultats</H2>
          <View style={[styles.card, { marginHorizontal: 0, overflow: 'hidden' }]}>
            {results.map((m, i) => (
              <ResultRow key={m.id} m={m} followed={followed} first={i === 0} now={now} />
            ))}
          </View>
        </View>
      )}

      <Text style={styles.footnote}>Données ESPN · tire vers le bas pour actualiser. Touche un blason pour voir la fiche de l’équipe. « À conf. » : horaire pas encore fixé.</Text>
    </ScrollView>
  );
}

// ---------- Carte d'un match en direct ----------
function LiveCard({ m, goal, followed, now, onOpen }: { m: Match; goal: Goal | null; followed: TeamLite[]; now: number; onOpen: (s: MatchSide) => void }) {
  const { reduceMotion } = useStore();
  const hc = sideColor(m.homeTeam, followed);
  const ac = sideColor(m.awayTeam, followed);
  const progress = liveProgress(m, now);
  const goalScale = useAnimatedValue(1);
  useEffect(() => {
    if (!goal || reduceMotion) return;
    goalScale.setValue(0.7);
    Animated.spring(goalScale, { toValue: 1, friction: 4, useNativeDriver: true }).start();
  }, [goal, goalScale, reduceMotion]);
  const goalBg = goal ? (goal.side === 'home' ? hc : ac) : C.ink;

  const line = (side: MatchSide, score: number | null, winner: boolean) => (
    <Pressable onPress={() => onOpen(side)} accessibilityRole="button" accessibilityLabel={`${teamName(side)}, ${score ?? 0} but${(score ?? 0) > 1 ? 's' : ''}, voir la fiche`} style={[styles.row, { gap: 10, minHeight: 44 }]}>
      <Crest team={side} size={28} />
      <Text style={{ flex: 1, fontFamily: winner ? F.bold : F.semi, fontSize: 17, color: C.ink }} numberOfLines={1}>
        {teamName(side)}
      </Text>
      <Pop trigger={score}>
        <Text style={{ fontFamily: F.cond, fontSize: 34, lineHeight: 36, color: C.ink }}>{score ?? 0}</Text>
      </Pop>
    </Pressable>
  );

  const h = m.score.fullTime.home;
  const a = m.score.fullTime.away;
  return (
    <Rise style={[styles.card, { marginTop: 16, padding: 16, gap: 10 }]}>
      {goal && (
        <Animated.View accessibilityLiveRegion="assertive" style={{ padding: 12, borderRadius: 14, backgroundColor: goalBg, transform: [{ scale: goalScale }] }}>
          <Text style={{ fontFamily: F.cond, fontSize: 26, textAlign: 'center', color: onColor(goalBg), textTransform: 'uppercase' }}>{goal.text}</Text>
        </Animated.View>
      )}
      <View style={[styles.row, { justifyContent: 'space-between' }]}>
        <View style={[styles.row, { gap: 8 }]}>
          <PulseDot />
          <Text style={{ fontFamily: F.bold, fontSize: 13, color: C.live }}>EN DIRECT · {liveMinute(m, now)}</Text>
        </View>
        <CompTag m={m} />
      </View>
      {!!m.round && <Text style={{ fontFamily: F.regular, fontSize: 12, color: C.muted, marginTop: -4 }}>{m.round}</Text>}
      {line(m.homeTeam, h, (h ?? 0) > (a ?? 0))}
      {line(m.awayTeam, a, (a ?? 0) > (h ?? 0))}
      <View accessibilityElementsHidden style={{ height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: C.line, flexDirection: 'row' }}>
        <View style={{ width: `${progress * 50}%`, backgroundColor: hc }} />
        <View style={{ width: `${progress * 50}%`, backgroundColor: ac }} />
      </View>
    </Rise>
  );
}

// ---------- Étiquette de compétition (couleur de la compétition) ----------
function CompTag({ m }: { m: Match }) {
  const bg = compColor(m.competition.code);
  return (
    <View style={{ alignSelf: 'flex-start', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 8, backgroundColor: bg }}>
      <Text style={{ fontFamily: F.bold, fontSize: 11, color: onColor(bg) }} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
        {compFlag(m.competition.code)} {compShort(m.competition.code, m.competition.name)}
      </Text>
    </View>
  );
}

// ---------- Ligne d'un match à venir ----------
function MatchRow({ m, followed, onOpen }: { m: Match; followed: TeamLite[]; onOpen: (s: MatchSide) => void }) {
  const special = statusLabel(m) || (m.timeTbd ? 'À conf.' : '');
  const followedIds = new Set(followed.map((t) => t.id));
  const teamLine = (s: MatchSide) => (
    <Pressable onPress={() => onOpen(s)} accessibilityRole="button" accessibilityLabel={`Fiche ${teamName(s)}`} style={[styles.row, { gap: 8, minHeight: 30 }]}>
      <Crest team={s} size={22} />
      <Text style={{ flexShrink: 1, fontFamily: followedIds.has(s.id ?? -1) ? F.bold : F.regular, fontSize: 15, color: C.ink }} numberOfLines={1}>
        {teamName(s)}
      </Text>
    </Pressable>
  );
  return (
    <View style={[styles.card, { marginHorizontal: 0, flexDirection: 'row', overflow: 'hidden' }]}>
      {/* Bande à gauche : couleurs des deux équipes (domicile en haut, extérieur en bas) */}
      <View style={{ width: 8 }}>
        <View style={{ flex: 1, backgroundColor: sideColor(m.homeTeam, followed) }} />
        <View style={{ flex: 1, backgroundColor: sideColor(m.awayTeam, followed) }} />
      </View>
      <View style={[styles.row, { flex: 1, gap: 12, paddingVertical: 10, paddingLeft: 12, paddingRight: 10 }]}>
        <View style={{ width: 104, gap: 4 }}>
          <Text
            accessibilityLabel={m.timeTbd && !statusLabel(m) ? 'Horaire à confirmer' : undefined}
            style={{ fontFamily: F.cond, fontSize: special ? 18 : 26, lineHeight: 28, color: statusLabel(m) ? C.live : special ? C.muted : C.ink }}
          >
            {special || kickoffTime(m)}
          </Text>
          <CompTag m={m} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          {teamLine(m.homeTeam)}
          {teamLine(m.awayTeam)}
          {!!m.round && <Text style={{ fontFamily: F.regular, fontSize: 12, color: C.muted }}>{m.round}</Text>}
        </View>
      </View>
      {/* Bande à droite : couleur de la compétition */}
      <View style={{ width: 8, backgroundColor: compColor(m.competition.code) }} />
    </View>
  );
}

// ---------- Ligne d'un résultat ----------
function ResultRow({ m, followed, first, now }: { m: Match; followed: TeamLite[]; first: boolean; now: Date }) {
  const ids = new Set(followed.map((t) => t.id));
  const mine = ids.has(m.homeTeam.id ?? -1) ? 'HOME_TEAM' : 'AWAY_TEAM';
  const r = m.score.winner === 'DRAW' ? 'N' : m.score.winner === mine ? 'V' : 'D';
  const bg = r === 'V' ? C.win : r === 'N' ? C.draw : C.loss;
  const words = { V: 'victoire', N: 'match nul', D: 'défaite' }[r];
  // Tirs au but : le score reste nul mais il y a un vainqueur
  const pens = m.pens ? `tab ${m.pens.home}-${m.pens.away}` : '';
  return (
    <View
      accessible
      accessibilityLabel={`${teamName(m.homeTeam)} ${m.score.fullTime.home} – ${m.score.fullTime.away} ${teamName(m.awayTeam)}${m.pens ? `, tirs au but ${m.pens.home} à ${m.pens.away}` : ''}, ${words}, ${dayLabel(new Date(m.utcDate), now)}`}
      style={[styles.row, { gap: 10, paddingVertical: 12, paddingHorizontal: 14, borderTopWidth: first ? 0 : 1, borderTopColor: C.line }]}
    >
      <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ fontFamily: F.cond, fontSize: 16, color: onColor(bg) }}>{r}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: F.semi, fontSize: 15, color: C.ink }} numberOfLines={1}>
          {teamName(m.homeTeam)} – {teamName(m.awayTeam)}
        </Text>
        <View style={[styles.row, { gap: 6 }]}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: compColor(m.competition.code) }} />
          <Text style={{ flexShrink: 1, fontFamily: F.regular, fontSize: 12, color: C.muted }} numberOfLines={1}>
            {dayLabel(new Date(m.utcDate), now)} · {compShort(m.competition.code, m.competition.name)}
            {pens ? ` · ${pens}` : ''}
          </Text>
        </View>
      </View>
      <Text style={{ fontFamily: F.cond, fontSize: 24, color: C.ink }}>
        {m.score.fullTime.home} – {m.score.fullTime.away}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  hero: { paddingHorizontal: 16, paddingBottom: 14, borderBottomLeftRadius: 24, borderBottomRightRadius: 24 },
  heartPick: { width: 40, height: 40, borderRadius: 20, borderWidth: 2, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.9)' },
  next: { marginTop: 8, padding: 12, borderRadius: 18 },
  nextTitle: { fontFamily: F.cond, fontSize: 22, lineHeight: 26, textTransform: 'uppercase' },
  cdPill: { gap: 6, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, marginLeft: 8 },
  crestBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.9)', alignItems: 'center', justifyContent: 'center' },
  cta: { minHeight: 44, paddingHorizontal: 16, borderRadius: 22, justifyContent: 'center' },
  filter: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, borderRadius: 22, borderWidth: 1 },
  card: { marginHorizontal: 16, borderRadius: 18, backgroundColor: C.surface, shadowColor: '#111827', shadowOpacity: 0.06, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } },
  notice: { marginTop: 16, padding: 14, gap: 4 },
  footnote: { marginTop: 20, marginHorizontal: 20, fontFamily: F.regular, fontSize: 12, color: C.muted },
});
