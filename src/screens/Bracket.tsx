// Tableau d'une coupe en arbre : deux tours côte à côte, flèches pour passer d'un tour à l'autre.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View, StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useStore } from '../store';
import { ApiError, cupMatches } from '../api';
import { C, F } from '../theme';
import { buildRounds, defaultRoundIndex, pairRounds, type Round, type Tie } from '../bracket';
import { dayLabel, hhmm, teamName } from '../format';
import type { MatchSide, TeamLite } from '../types';
import { Crest, Rise } from '../ui';

const CARD_H = 64;
const GAP = 8;
const LINK_W = 18;

export function Bracket({ code, refreshKey, season }: { code: string; refreshKey: number; season?: number }) {
  const { followed, heart, openTeam, tap } = useStore();
  const [rounds, setRounds] = useState<Round[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [idx, setIdx] = useState(0);
  const followedIds = useMemo(() => followed.map((t) => t.id), [followed]);
  const seq = useRef(0);

  const load = useCallback(
    async (force: boolean) => {
      const my = ++seq.current; // une réponse en retard (autre coupe, autre saison) est ignorée
      setError(null);
      try {
        const r = await cupMatches(code, force, season);
        if (my !== seq.current) return;
        const rs = buildRounds(r.data.matches, code);
        setRounds(rs);
        setIdx((i) => (force ? i : defaultRoundIndex(rs, followedIds)));
      } catch (e) {
        if (my !== seq.current) return;
        setRounds(null);
        setError(e instanceof ApiError ? e.message : 'Erreur de chargement.');
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [code, season],
  );

  useEffect(() => {
    setRounds(null);
    load(false);
  }, [load]);
  useEffect(() => {
    if (refreshKey > 0) load(true);
  }, [refreshKey, load]);

  if (error) {
    return (
      <View style={[styles.card, { padding: 16, marginTop: 12 }]}>
        <Text style={{ fontFamily: F.semi, fontSize: 14, color: C.ink }}>{error}</Text>
      </View>
    );
  }
  if (!rounds) return <ActivityIndicator style={{ marginTop: 32 }} color={C.ink} />;
  if (rounds.length === 0) {
    return (
      <View style={[styles.card, { padding: 16, marginTop: 12 }]}>
        <Text style={{ fontFamily: F.semi, fontSize: 14, color: C.soft }}>{season != null ? "Pas de tableau disponible pour cette édition." : "Le tableau de cette compétition n'est pas encore connu."}</Text>
      </View>
    );
  }

  const i = Math.min(idx, rounds.length - 1);
  const left = rounds[i];
  const right = rounds[i + 1] ?? null;
  const groups = pairRounds(left, right);
  const go = (d: number) => {
    tap();
    setIdx(Math.max(0, Math.min(rounds.length - 1, i + d)));
  };
  const canPrev = i > 0;
  const canNext = i < rounds.length - 1;

  const open = (s: MatchSide) => {
    if (!s.id) return;
    const t: TeamLite = followed.find((f) => f.id === s.id) ?? { id: s.id, name: s.name ?? '', shortName: s.shortName ?? '', tla: s.tla ?? '', crest: s.crest ?? '', color: s.color };
    openTeam(t);
  };

  return (
    <View style={{ marginTop: 12 }}>
      {/* Navigation entre les tours */}
      <View style={[styles.row, { marginHorizontal: 12, gap: 4 }]}>
        <Arrow dir="left" enabled={canPrev} onPress={() => go(-1)} label={canPrev ? `Tour précédent : ${rounds[i - 1].label}` : 'Pas de tour précédent'} color={heart.bg} />
        <View style={{ flex: 1, alignItems: 'center' }} accessible accessibilityLiveRegion="polite">
          <Text style={styles.roundTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
            {right ? `${left.short}  →  ${right.short}` : left.label}
          </Text>
          <View style={[styles.row, { gap: 5, marginTop: 4 }]}>
            {rounds.map((r, k) => (
              <View key={r.key} style={{ width: k === i || k === i + 1 ? 14 : 6, height: 6, borderRadius: 3, backgroundColor: k === i || k === i + 1 ? heart.bg : C.line }} />
            ))}
          </View>
        </View>
        <Arrow dir="right" enabled={canNext} onPress={() => go(1)} label={canNext ? `Tour suivant : ${rounds[i + 1].label}` : 'Pas de tour suivant'} color={heart.bg} />
      </View>

      {/* En-têtes des colonnes */}
      <View style={[styles.row, { marginHorizontal: 16, marginTop: 10 }]}>
        <Text style={[styles.colHead, { flex: 1 }]}>{left.label}</Text>
        {right && <View style={{ width: LINK_W }} />}
        {right && <Text style={[styles.colHead, { flex: 1 }]}>{right.label}</Text>}
      </View>

      {/* Les blocs du tableau */}
      <View style={{ marginHorizontal: 16, marginTop: 6, gap: 14 }}>
        {groups.map((g, gi) => (
          <Rise key={`${left.key}-${gi}`} delay={Math.min(gi, 8) * 40}>
            <View style={styles.row}>
              <View style={{ flex: 1, gap: GAP }}>
                {g.lefts.length ? (
                  g.lefts.map((t, k) => (t ? <TieCard key={t.key} t={t} followedIds={followedIds} tint={heart.tint} onOpen={open} /> : <Placeholder key={`p${k}`} text="À déterminer" />))
                ) : (
                  <Placeholder text="Qualifié directement" />
                )}
              </View>
              {right && <Link count={Math.max(1, g.lefts.length)} />}
              {right && <View style={{ flex: 1 }}>{g.right ? <TieCard t={g.right} followedIds={followedIds} tint={heart.tint} onOpen={open} /> : <Placeholder text="À déterminer" />}</View>}
            </View>
          </Rise>
        ))}
      </View>
      <Text style={styles.note}>Score cumulé pour les matchs aller-retour. ✓ = équipe qualifiée. Touche une équipe pour voir sa fiche.</Text>
    </View>
  );
}

function Arrow({ dir, enabled, onPress, label, color }: { dir: 'left' | 'right'; enabled: boolean; onPress: () => void; label: string; color: string }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!enabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !enabled }}
      style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: enabled ? C.surface : 'transparent', borderWidth: enabled ? 1 : 0, borderColor: C.line }}
    >
      <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={enabled ? color === '#FFFFFF' ? C.ink : color : C.line} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
        <Path d={dir === 'left' ? 'M15 18l-6-6 6-6' : 'M9 6l6 6-6 6'} />
      </Svg>
    </Pressable>
  );
}

// Traits qui relient 1 ou 2 confrontations à celle du tour suivant.
function Link({ count }: { count: number }) {
  const h = count * CARD_H + (count - 1) * GAP;
  const top = CARD_H / 2;
  const bottom = h - CARD_H / 2;
  const mid = h / 2;
  const d = count === 2 ? `M0 ${top} H${LINK_W / 2} V${bottom} H0 M${LINK_W / 2} ${mid} H${LINK_W}` : `M0 ${mid} H${LINK_W}`;
  return (
    <Svg width={LINK_W} height={h} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Path d={d} stroke="#9CA3AF" strokeWidth={1.5} fill="none" />
    </Svg>
  );
}

function Placeholder({ text }: { text: string }) {
  return (
    <View style={[styles.tie, { alignItems: 'center', justifyContent: 'center', backgroundColor: 'transparent', borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#9CA3AF' }]}>
      <Text style={{ fontFamily: F.semi, fontSize: 12, color: C.muted }} maxFontSizeMultiplier={1.3}>
        {text}
      </Text>
    </View>
  );
}

function TieCard({ t, followedIds, tint, onOpen }: { t: Tie; followedIds: number[]; tint: string; onOpen: (s: MatchSide) => void }) {
  const mine = [t.home.id, t.away.id].some((id) => id != null && followedIds.includes(id));
  const lastLeg = t.legs[t.legs.length - 1];
  const foot =
    t.state === 'live'
      ? 'EN DIRECT'
      : t.state === 'pre'
        ? `${dayLabel(new Date(t.lastDate))} · ${lastLeg?.timeTbd ? 'à conf.' : hhmm(new Date(t.lastDate))}${t.legs.length > 1 ? ' (retour)' : ''}`
        : t.pens
          ? `tab ${t.pens.home}-${t.pens.away}`
          : t.legs.length > 1
            ? 'aller-retour'
            : '';
  const line = (s: MatchSide, score: number | null) => {
    const won = t.winnerId != null && s.id === t.winnerId;
    const lost = t.winnerId != null && s.id !== t.winnerId;
    const follow = s.id != null && followedIds.includes(s.id);
    return (
      <Pressable onPress={() => onOpen(s)} accessibilityRole="button" accessibilityLabel={`${teamName(s)}${score != null ? `, ${score}` : ''}${won ? ', qualifié' : ''}`} style={[styles.row, { gap: 5, height: 22 }]}>
        <Crest team={s} size={16} />
        <Text style={{ flex: 1, fontFamily: follow || won ? F.bold : F.regular, fontSize: 13, color: lost ? C.muted : C.ink }} numberOfLines={1} maxFontSizeMultiplier={1.3}>
          {teamName(s)}
        </Text>
        {won && (
          <Text style={{ fontFamily: F.bold, fontSize: 12, color: C.win }} maxFontSizeMultiplier={1.3}>
            ✓
          </Text>
        )}
        <Text style={{ fontFamily: F.cond, fontSize: 16, color: lost ? C.muted : C.ink, minWidth: 12, textAlign: 'right' }} maxFontSizeMultiplier={1.3}>
          {score ?? ''}
        </Text>
      </Pressable>
    );
  };
  return (
    <View style={[styles.tie, { backgroundColor: mine ? tint : C.surface, borderColor: t.state === 'live' ? C.live : mine ? C.ink : C.line }]}>
      {line(t.home, t.agg.home)}
      {line(t.away, t.agg.away)}
      <Text style={{ fontFamily: F.semi, fontSize: 10, color: t.state === 'live' ? C.live : C.muted, marginLeft: 21 }} numberOfLines={1} maxFontSizeMultiplier={1.3}>
        {foot}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  card: { marginHorizontal: 16, borderRadius: 20, backgroundColor: C.surface, overflow: 'hidden' },
  roundTitle: { fontFamily: F.cond, fontSize: 22, color: C.ink, textTransform: 'uppercase' },
  colHead: { fontFamily: F.semi, fontSize: 12, color: C.muted },
  tie: { height: CARD_H, borderRadius: 12, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 4, justifyContent: 'center' },
  note: { marginHorizontal: 20, marginTop: 14, fontFamily: F.regular, fontSize: 12, color: C.muted },
});
