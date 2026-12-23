// État global de l'app : équipes suivies, équipe de cœur, onglet, fiche ouverte, messages.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import Storage from 'expo-sqlite/kv-store';
import { AccessibilityInfo } from 'react-native';
import * as Haptics from 'expo-haptics';
import type { TeamLite } from './types';
import { teamColors, onColor, softOn, mix } from './colors';
import { DEFAULT_HEART } from './theme';
import { teamName } from './format';
import { pruneCache } from './api';

// v2 : identifiants ESPN (les anciens, de football-data.org, sont ignorés)
const K_FOLLOWED = 'v2.followed';
const K_HEART = 'v2.heart';

export type Tab = 'home' | 'table' | 'teams';

type HeartTheme = { bg: string; ink: string; soft: string; tint: string; secondary: string };

type Store = {
  ready: boolean;
  followed: TeamLite[];
  isFollowed: (id: number) => boolean;
  toggleFollow: (t: TeamLite) => void;
  patchTeams: (patch: Record<number, Partial<TeamLite>>) => void;
  heartId: number | null;
  heartTeam: TeamLite | null;
  setHeart: (t: TeamLite) => void;
  heart: HeartTheme;
  tab: Tab;
  setTab: (t: Tab) => void;
  sheetTeam: TeamLite | null;
  openTeam: (t: TeamLite | null) => void;
  flash: (text: string) => void;
  reduceMotion: boolean;
  tap: () => void;
};

type ToastState = { text: string; n: number; visible: boolean } | null;

const Ctx = createContext<Store | null>(null);
// Message flottant à part : il change souvent, inutile de redessiner toute l'app à chaque fois.
const ToastCtx = createContext<ToastState>(null);

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore hors de StoreProvider');
  return s;
}

export function useToast(): ToastState {
  return useContext(ToastCtx);
}

function heartTheme(t: TeamLite | null): HeartTheme {
  const { primary, secondary } = t ? teamColors(t) : { primary: DEFAULT_HEART, secondary: '#FFFFFF' };
  return { bg: primary, ink: onColor(primary), soft: softOn(primary), tint: mix(primary, '#FFFFFF', 0.88), secondary };
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [followed, setFollowed] = useState<TeamLite[]>([]);
  const [heartId, setHeartId] = useState<number | null>(null);
  const [tab, setTabState] = useState<Tab>('home');
  const [sheetTeam, setSheetTeam] = useState<TeamLite | null>(null);
  const [toast, setToast] = useState<ToastState>(null);
  const [reduceMotion, setReduceMotion] = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Copies à jour pour les actions (évite de travailler sur une liste périmée si on tape vite)
  const followedRef = useRef(followed);
  const heartRef = useRef(heartId);
  useEffect(() => {
    followedRef.current = followed;
    heartRef.current = heartId;
  }, [followed, heartId]);

  useEffect(() => {
    (async () => {
      try {
        const f = await Storage.getItem(K_FOLLOWED);
        if (f) setFollowed(JSON.parse(f));
        const h = await Storage.getItem(K_HEART);
        if (h) setHeartId(Number(h));
      } catch {
        // première ouverture ou données illisibles : on repart de zéro
      }
      setReady(true);
      setTimeout(pruneCache, 5_000); // ménage du cache, après le démarrage
    })();
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (ready) Storage.setItem(K_FOLLOWED, JSON.stringify(followed)).catch(() => {});
  }, [followed, ready]);
  useEffect(() => {
    if (ready) Storage.setItem(K_HEART, heartId == null ? '' : String(heartId)).catch(() => {});
  }, [heartId, ready]);

  const flash = useCallback((text: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast((t) => ({ text, n: (t?.n ?? 0) + 1, visible: true }));
    AccessibilityInfo.announceForAccessibility(text); // VoiceOver lit le message
    toastTimer.current = setTimeout(() => setToast((t) => (t ? { ...t, visible: false } : t)), 2600);
  }, []);

  const tap = useCallback(() => {
    Haptics.selectionAsync().catch(() => {});
  }, []);

  const isFollowed = useCallback((id: number) => followed.some((t) => t.id === id), [followed]);

  const toggleFollow = useCallback(
    (t: TeamLite) => {
      tap();
      const cur = followedRef.current;
      const was = cur.some((x) => x.id === t.id);
      const next = was ? cur.filter((x) => x.id !== t.id) : [...cur, t];
      followedRef.current = next;
      setFollowed(next);
      if (was && heartRef.current === t.id) setHeartId(next[0]?.id ?? null);
      if (!was && heartRef.current == null) setHeartId(t.id);
      flash(was ? `${teamName(t)} retirée de tes équipes` : `Tu suis ${teamName(t)}`);
    },
    [flash, tap],
  );

  // Corrige des infos d'équipes suivies (ex. le vrai championnat, déduit de leurs matchs).
  const patchTeams = useCallback((patch: Record<number, Partial<TeamLite>>) => {
    setFollowed((list) => {
      let changed = false;
      const next = list.map((t) => {
        const p = patch[t.id];
        if (!p || Object.entries(p).every(([k, v]) => t[k as keyof TeamLite] === v)) return t;
        changed = true;
        return { ...t, ...p };
      });
      return changed ? next : list;
    });
  }, []);

  const setHeart = useCallback(
    (t: TeamLite) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      setFollowed((f) => (f.some((x) => x.id === t.id) ? f : [...f, t]));
      setHeartId(t.id);
      flash(`${teamName(t)} devient ton équipe de cœur`);
    },
    [flash],
  );

  const setTab = useCallback(
    (t: Tab) => {
      tap();
      setTabState(t);
    },
    [tap],
  );

  const heartTeam = useMemo(() => followed.find((t) => t.id === heartId) ?? null, [followed, heartId]);
  const heart = useMemo(() => heartTheme(heartTeam), [heartTeam]);

  const value = useMemo<Store>(
    () => ({
      ready,
      followed,
      isFollowed,
      toggleFollow,
      patchTeams,
      heartId,
      heartTeam,
      setHeart,
      heart,
      tab,
      setTab,
      sheetTeam,
      openTeam: setSheetTeam,
      flash,
      reduceMotion,
      tap,
    }),
    [ready, followed, isFollowed, toggleFollow, patchTeams, heartId, heartTeam, setHeart, heart, tab, setTab, sheetTeam, flash, reduceMotion, tap],
  );

  return (
    <Ctx.Provider value={value}>
      <ToastCtx.Provider value={toast}>{children}</ToastCtx.Provider>
    </Ctx.Provider>
  );
}
