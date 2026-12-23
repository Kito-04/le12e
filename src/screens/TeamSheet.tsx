// Fiche équipe : toutes ses compétitions (championnat, coupes, Europe), forme, prochains matchs.
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, Text, View, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../store';
import { standings, teamDetail, teamMatches } from '../api';
import { C, F } from '../theme';
import { onColor, softOn, teamColors } from '../colors';
import { compFlag, compLabel, hasTable, isFriendly, mainLeague } from '../competitions';
import type { Match, Standing, TeamDetail, TeamLite } from '../types';
import { dayLabel, frName, isFinished, isLive, isUpcoming, ordinal, teamName, whenLabel } from '../format';
import { CloseIcon, Crest, H2, HeartIcon, Rise } from '../ui';

export function TeamSheet() {
  const { sheetTeam, openTeam } = useStore();
  return (
    <Modal visible={!!sheetTeam} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => openTeam(null)}>
      {sheetTeam && <Sheet team={sheetTeam} />}
    </Modal>
  );
}

type CompInfo = { code: string; label: string; info: string; next: string; done: boolean };

function Sheet({ team }: { team: TeamLite }) {
  const { openTeam, isFollowed, toggleFollow, heartId, setHeart } = useStore();
  const insets = useSafeAreaInsets();
  const [detail, setDetail] = useState<TeamDetail | null>(null);
  const [matches, setMatches] = useState<Match[] | null>(null);
  const [tables, setTables] = useState<Record<string, Standing[]>>({});
  const [error, setError] = useState<string | null>(null);
  const [now] = useState(() => Date.now()); // heure d'ouverture de la fiche

  useEffect(() => {
    let alive = true;
    teamDetail(team.id)
      .then((r) => alive && setDetail(r.data))
      .catch(() => {});
    teamMatches(team.id)
      .then((r) => {
        if (!alive) return;
        setMatches(r.data.matches);
        // Classements des compétitions qui en ont un (championnat, phase de ligue européenne)
        const codes = [...new Set(r.data.matches.map((m) => m.competition.code))].filter(hasTable);
        for (const c of codes) {
          standings(c)
            .then((s) => alive && setTables((t) => ({ ...t, [c]: s.data.standings })))
            .catch(() => {});
        }
      })
      .catch((e) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, [team.id]);

  // Championnat : celui où l'équipe joue vraiment (d'après ses matchs), sinon celui connu d'ESPN
  const realLeague = matches ? mainLeague(matches, now) : null;
  const full: TeamLite = { ...team, color: team.color ?? detail?.color, alt: team.alt ?? detail?.alt, league: realLeague ?? team.league ?? detail?.league };
  const { primary } = teamColors(full);
  const ink = onColor(primary);
  const soft = softOn(primary);
  const followed = isFollowed(team.id);
  const isHeart = heartId === team.id;
  const league = full.league;

  const rowIn = (code: string) => tables[code]?.flatMap((s) => s.table).find((r) => r.team.id === team.id);
  const leagueRow = league ? rowIn(league) : undefined;

  const all = matches ?? [];
  const played = all.filter(isFinished);
  const last5 = played.slice(-5);
  const next = all.filter((m) => isUpcoming(m) || isLive(m)).slice(0, 4);
  const form = last5.map((m) => {
    const home = m.homeTeam.id === team.id;
    const r = m.score.winner === 'DRAW' ? 'N' : (m.score.winner === 'HOME_TEAM') === home ? 'V' : 'D';
    return { r, score: `${m.score.fullTime.home}-${m.score.fullTime.away}` };
  });

  // Une ligne par compétition jouée cette saison (hors amicaux).
  const comps: CompInfo[] = [];
  const seen = new Set<string>();
  const season = all.filter((m) => !isFriendly(m.competition.code) && now - new Date(m.utcDate).getTime() < 330 * 86_400_000);
  for (const m of season) {
    const code = m.competition.code;
    if (seen.has(code)) continue;
    seen.add(code);
    const inComp = season.filter((x) => x.competition.code === code);
    const upcomingHere = inComp.find((x) => isUpcoming(x) || isLive(x));
    const lastHere = [...inComp].reverse().find(isFinished);
    const row = rowIn(code);
    let info = row ? `${ordinal(row.position)} · ${row.points} pts · ${row.won}V ${row.draw}N ${row.lost}D` : '';
    if (!info) info = upcomingHere?.round || lastHere?.round || (hasTable(code) ? 'Championnat' : 'Coupe');
    let nextTxt = '';
    if (upcomingHere) {
      const opp = upcomingHere.homeTeam.id === team.id ? upcomingHere.awayTeam : upcomingHere.homeTeam;
      nextTxt = `Prochain : ${teamName(opp)}, ${dayLabel(new Date(upcomingHere.utcDate))}`;
    } else if (lastHere) {
      const opp = lastHere.homeTeam.id === team.id ? lastHere.awayTeam : lastHere.homeTeam;
      nextTxt = `Dernier : ${lastHere.score.fullTime.home}-${lastHere.score.fullTime.away} contre ${teamName(opp)}`;
    }
    comps.push({ code, label: compLabel(code, m.competition.name), info, next: nextTxt, done: !upcomingHere });
  }
  // Championnat principal en premier, puis compétitions encore en cours.
  comps.sort((a, b) => Number(b.code === league) - Number(a.code === league) || Number(a.done) - Number(b.done));

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
      <View style={[styles.hero, { backgroundColor: primary }]}>
        <Text aria-hidden style={[styles.ghost, { color: ink }]} numberOfLines={1}>
          {team.tla}
        </Text>
        <Pressable onPress={() => openTeam(null)} accessibilityRole="button" accessibilityLabel="Fermer la fiche" style={styles.close}>
          <CloseIcon color="#FFFFFF" />
        </Pressable>
        <View style={[styles.row, { gap: 14 }]}>
          <Rise>
            <View style={styles.crestBox}>
              <Crest team={full} size={52} />
            </View>
          </Rise>
          <View style={{ flex: 1, paddingRight: 40 }}>
            <Text accessibilityRole="header" style={[styles.title, { color: ink }]} numberOfLines={2}>
              {frName(team.name)}
            </Text>
            <Text style={{ fontFamily: F.semi, fontSize: 14, color: soft }}>
              {leagueRow ? `${ordinal(leagueRow.position)} de ${compLabel(league)} · ${leagueRow.points} pts` : league ? compLabel(league) : ' '}
            </Text>
          </View>
        </View>
      </View>

      {error && !matches && <Text style={[styles.note, { marginTop: 16 }]}>{error}</Text>}
      {!matches && !error && <ActivityIndicator style={{ marginTop: 32 }} color={C.ink} />}

      {comps.length > 0 && (
        <View style={styles.section}>
          <H2>Ses compétitions</H2>
          <View style={styles.card}>
            {comps.map((c, i) => (
              <View key={c.code} style={[styles.row, { gap: 12, padding: 14, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }]}>
                <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: c.done ? C.draw : C.win }} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: F.bold, fontSize: 15, color: C.ink }}>
                    {compFlag(c.code)} {c.label}
                  </Text>
                  <Text style={{ fontFamily: F.regular, fontSize: 13, color: C.soft }}>{c.info}</Text>
                  {!!c.next && <Text style={{ fontFamily: F.regular, fontSize: 12, color: C.muted }}>{c.next}</Text>}
                </View>
              </View>
            ))}
          </View>
        </View>
      )}

      {form.length > 0 && (
        <View style={styles.section}>
          <H2>Forme</H2>
          <View style={[styles.row, { gap: 8 }]} accessible accessibilityLabel={'5 derniers matchs : ' + form.map((f) => ({ V: 'victoire', N: 'nul', D: 'défaite' })[f.r as 'V' | 'N' | 'D']).join(', ')}>
            {form.map((f, i) => {
              const bg = f.r === 'V' ? C.win : f.r === 'N' ? C.draw : C.loss;
              return (
                <Rise key={i} delay={i * 70} style={{ alignItems: 'center', gap: 4 }}>
                  <View style={{ width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: bg }}>
                    <Text style={{ fontFamily: F.cond, fontSize: 22, color: onColor(bg) }}>{f.r}</Text>
                  </View>
                  <Text style={{ fontFamily: F.regular, fontSize: 11, color: C.muted }}>{f.score}</Text>
                </Rise>
              );
            })}
          </View>
        </View>
      )}

      {next.length > 0 && (
        <View style={styles.section}>
          <H2>Prochains matchs</H2>
          <View style={styles.card}>
            {next.map((m, i) => {
              const home = m.homeTeam.id === team.id;
              const opp = home ? m.awayTeam : m.homeTeam;
              return (
                <View key={m.id} style={[styles.row, { gap: 12, padding: 14, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }]}>
                  <Crest team={opp} size={26} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontFamily: F.semi, fontSize: 15, color: C.ink }} numberOfLines={1}>
                      {home ? 'contre' : 'chez'} {teamName(opp)}
                    </Text>
                    <Text style={{ fontFamily: F.regular, fontSize: 13, color: C.muted }} numberOfLines={1}>
                      {isLive(m) ? 'En direct' : whenLabel(new Date(m.utcDate), new Date(now), m.timeTbd)} · {[m.competition.name, m.round].filter(Boolean).join(' · ')}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        </View>
      )}

      <View style={[styles.section, { gap: 10 }]}>
        <Pressable onPress={() => toggleFollow(full)} accessibilityRole="button" style={[styles.big, { backgroundColor: followed ? C.surface : primary, borderWidth: followed ? 2 : 0, borderColor: C.line }]}>
          <Text style={{ fontFamily: F.bold, fontSize: 16, color: followed ? C.ink : ink }}>{followed ? 'Ne plus suivre' : `Suivre ${teamName(team)}`}</Text>
        </Pressable>
        {!isHeart && (
          <Pressable onPress={() => setHeart(full)} accessibilityRole="button" style={[styles.big, styles.row, { justifyContent: 'center', gap: 8, backgroundColor: C.surface, borderWidth: 2, borderColor: C.line }]}>
            <HeartIcon color={C.heart} size={20} />
            <Text style={{ fontFamily: F.bold, fontSize: 16, color: C.ink }}>En faire mon équipe de cœur</Text>
          </Pressable>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  hero: { paddingTop: 24, paddingHorizontal: 20, paddingBottom: 20, borderBottomLeftRadius: 24, borderBottomRightRadius: 24, overflow: 'hidden' },
  ghost: { position: 'absolute', right: -10, bottom: -24, fontFamily: F.cond, fontSize: 130, lineHeight: 130, opacity: 0.12 },
  close: { position: 'absolute', top: 14, right: 12, width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.35)' },
  crestBox: { width: 68, height: 68, borderRadius: 34, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: F.cond, fontSize: 30, lineHeight: 34, textTransform: 'uppercase' },
  section: { paddingTop: 18, paddingHorizontal: 16 },
  card: { borderRadius: 20, backgroundColor: C.surface, overflow: 'hidden' },
  big: { minHeight: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  note: { marginHorizontal: 20, fontFamily: F.regular, fontSize: 13, color: C.soft },
});
