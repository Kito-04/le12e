// Briques visuelles partagées : logo, blasons, icônes, animations, onglets, messages.
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View, useAnimatedValue, type StyleProp, type ViewStyle, type TextStyle } from 'react-native';
import { Image } from 'expo-image';
import Svg, { Path, Circle } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F } from './theme';
import { onColor, teamColors } from './colors';
import { useStore, useToast, type Tab } from './store';

// ---------- Couleur animée (fond qui change en douceur) ----------
export function useAnimatedColor(color: string, reduce: boolean) {
  const anim = useAnimatedValue(1);
  const [pair, setPair] = useState<[string, string]>([color, color]);
  const last = useRef(color);
  useLayoutEffect(() => {
    if (last.current === color) return;
    setPair([last.current, color]);
    last.current = color;
    anim.setValue(reduce ? 1 : 0);
    if (!reduce) Animated.timing(anim, { toValue: 1, duration: 600, easing: Easing.out(Easing.quad), useNativeDriver: false }).start();
  }, [color, reduce, anim]);
  return anim.interpolate({ inputRange: [0, 1], outputRange: pair });
}

// ---------- Apparition (glisse vers le haut) ----------
export function Rise({ delay = 0, children, style }: { delay?: number; children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const { reduceMotion } = useStore();
  const v = useAnimatedValue(reduceMotion ? 1 : 0);
  useEffect(() => {
    if (reduceMotion) return;
    Animated.timing(v, { toValue: 1, duration: 380, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [v, delay, reduceMotion]);
  return (
    <Animated.View style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }]}>
      {children}
    </Animated.View>
  );
}

// ---------- Point rouge qui clignote (direct) ----------
export function PulseDot({ color = C.live }: { color?: string }) {
  const { reduceMotion } = useStore();
  const v = useAnimatedValue(1);
  useEffect(() => {
    if (reduceMotion) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 0.25, duration: 600, useNativeDriver: true }),
        Animated.timing(v, { toValue: 1, duration: 600, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [v, reduceMotion]);
  return <Animated.View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color, opacity: v }} />;
}

// ---------- « Pop » : petit rebond quand une valeur change ----------
export function Pop({ trigger, children, style }: { trigger: unknown; children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const { reduceMotion } = useStore();
  const v = useAnimatedValue(1);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (reduceMotion) return;
    v.setValue(0.6);
    Animated.spring(v, { toValue: 1, friction: 4, tension: 160, useNativeDriver: true }).start();
  }, [trigger, v, reduceMotion]);
  return <Animated.View style={[style, { transform: [{ scale: v }] }]}>{children}</Animated.View>;
}

// ---------- Logo « maillot 12 » ----------
export function Jersey({ size = 36, color, number }: { size?: number; color: string; number: string }) {
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 48 48">
        <Path d="M16 6L5 11l3.5 10 5.5-2.2V43h20V18.8l5.5 2.2L43 11 32 6c-1.2 3.4-4.4 5.6-8 5.6S17.2 9.4 16 6z" fill={color} />
      </Svg>
      <Text
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: size * 0.44,
          textAlign: 'center',
          fontFamily: F.cond,
          fontSize: size * 0.27,
          lineHeight: size * 0.3,
          color: number,
        }}
      >
        12
      </Text>
    </View>
  );
}

export function Wordmark({ color, size = 28 }: { color: string | Animated.AnimatedInterpolation<string>; size?: number }) {
  return (
    <Animated.Text style={{ fontFamily: F.cond, fontSize: size, lineHeight: size * 1.1, color, textTransform: 'uppercase' }}>
      Le 12<Animated.Text style={{ fontSize: size * 0.55 }}>e</Animated.Text>
    </Animated.Text>
  );
}

// ---------- Blason d'équipe ----------
type CrestTeam = { id: number | null; crest: string | null; tla: string | null; name?: string | null; color?: string };
export function Crest({ team, size }: { team: CrestTeam; size: number }) {
  const [failed, setFailed] = useState(false);
  if (!team.crest || failed) {
    const bg = team.id ? teamColors(team).primary : '#9CA3AF';
    return (
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ fontFamily: F.cond, fontSize: size * 0.34, color: onColor(bg) }}>{(team.tla ?? '?').slice(0, 3)}</Text>
      </View>
    );
  }
  return (
    <Image
      source={{ uri: team.crest }}
      style={{ width: size, height: size }}
      contentFit="contain"
      transition={200}
      cachePolicy="memory-disk"
      onError={() => setFailed(true)}
      accessible={false}
    />
  );
}

// ---------- Icônes ----------
type IconProps = { size?: number; color: string; filled?: boolean };
export function HeartIcon({ size = 22, color, filled }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? color : 'none'} stroke={color} strokeWidth={2}>
      <Path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 2.8 4.5 6.6 4.5c2.1 0 3.7 1.2 4.4 2.5.7-1.3 2.3-2.5 4.4-2.5 3.8 0 5.7 3.9 4.2 7.3C19.5 16.4 12 21 12 21z" />
    </Svg>
  );
}
export function ShirtIcon({ size = 22, color }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M16 4l5 2.5-1.8 5-2.7-1.1V21h-9V10.4l-2.7 1.1L3 6.5 8 4c.6 1.7 2.2 2.8 4 2.8s3.4-1.1 4-2.8z" />
    </Svg>
  );
}
export function TrophyIcon({ size = 22, color }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M8 21h8M12 17v4M7 4h10v4a5 5 0 0 1-10 0V4zM17 6h3v2a3 3 0 0 1-3 3M7 6H4v2a3 3 0 0 0 3 3" />
    </Svg>
  );
}
export function SearchIcon({ size = 18, color }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round">
      <Circle cx="11" cy="11" r="7" />
      <Path d="M21 21l-4.3-4.3" />
    </Svg>
  );
}
export function CloseIcon({ size = 20, color }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.5} strokeLinecap="round">
      <Path d="M6 6l12 12M18 6L6 18" />
    </Svg>
  );
}

// ---------- Interrupteur iOS ----------
export function Switch({ on, onPress, label, color }: { on: boolean; onPress: () => void; label: string; color: string }) {
  const { reduceMotion } = useStore();
  const v = useAnimatedValue(on ? 1 : 0);
  useEffect(() => {
    Animated.timing(v, { toValue: on ? 1 : 0, duration: reduceMotion ? 0 : 180, useNativeDriver: false }).start();
  }, [on, v, reduceMotion]);
  return (
    <Pressable onPress={onPress} accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked: on }} style={{ width: 62, height: 44, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={{ width: 51, height: 31, borderRadius: 16, padding: 2, backgroundColor: v.interpolate({ inputRange: [0, 1], outputRange: [C.switchOff, color] }) }}>
        <Animated.View
          style={{
            width: 27,
            height: 27,
            borderRadius: 14,
            backgroundColor: '#FFFFFF',
            shadowColor: '#000',
            shadowOpacity: 0.3,
            shadowRadius: 2,
            shadowOffset: { width: 0, height: 1 },
            transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, 20] }) }],
          }}
        />
      </Animated.View>
    </Pressable>
  );
}

// ---------- Pastille (onglet de compétition) ----------
// color : couleur de la compétition (mêmes couleurs que sur l'accueil) ; flag : drapeau du pays.
export function Chip({ label, on, onPress, a11y, color, flag }: { label: string; on: boolean; onPress: () => void; a11y?: string; color?: string; flag?: string }) {
  const { heart } = useStore();
  const fill = color ?? heart.bg;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={a11y ?? label}
      accessibilityState={{ selected: on }}
      style={{
        minHeight: 44,
        paddingHorizontal: 14,
        borderRadius: 22,
        borderWidth: color ? 2 : 1,
        borderColor: on ? fill : (color ?? C.line),
        backgroundColor: on ? fill : C.surface,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
      }}
    >
      {!!flag && <Text style={{ fontSize: 16 }}>{flag}</Text>}
      <Text style={{ fontFamily: F.bold, fontSize: 14, color: on ? onColor(fill) : C.ink }}>{label}</Text>
    </Pressable>
  );
}

export function H2({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[{ fontFamily: F.cond, fontSize: 20, lineHeight: 24, color: C.ink, textTransform: 'uppercase', marginHorizontal: 4, marginBottom: 8 }, style]}>{children}</Text>;
}

// ---------- Bandeau coloré en haut des onglets ----------
export function ScreenHeader({ title, sub }: { title: string; sub: string }) {
  const { heart, reduceMotion } = useStore();
  const insets = useSafeAreaInsets();
  const bg = useAnimatedColor(heart.bg, reduceMotion);
  return (
    <Animated.View style={{ paddingTop: insets.top + 8, paddingHorizontal: 20, paddingBottom: 12, backgroundColor: bg, borderBottomLeftRadius: 24, borderBottomRightRadius: 24 }}>
      <Text accessibilityRole="header" style={{ fontFamily: F.cond, fontSize: 30, lineHeight: 34, color: heart.ink, textTransform: 'uppercase' }}>
        {title}
      </Text>
      <Text style={{ fontFamily: F.regular, fontSize: 13, color: heart.soft }} numberOfLines={2}>
        {sub}
      </Text>
    </Animated.View>
  );
}

// ---------- Barre d'onglets ----------
const TABS: { id: Tab; label: string; Icon: (p: IconProps) => React.JSX.Element }[] = [
  { id: 'home', label: 'Accueil', Icon: ShirtIcon },
  { id: 'table', label: 'Classements', Icon: TrophyIcon },
  { id: 'teams', label: 'Équipes', Icon: HeartIcon },
];
export function TabBar() {
  const { tab, setTab, heart } = useStore();
  const insets = useSafeAreaInsets();
  return (
    <View accessibilityRole="tablist" style={[styles.nav, { paddingBottom: Math.max(insets.bottom, 12) }]}>
      {TABS.map(({ id, label, Icon }) => {
        const on = tab === id;
        const fg = on ? heart.ink : C.muted;
        return (
          <Pressable
            key={id}
            onPress={() => setTab(id)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            style={{ flex: 1, minHeight: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center', gap: 3, backgroundColor: on ? heart.bg : 'transparent' }}
          >
            <Icon color={fg} />
            <Text style={{ fontFamily: F.bold, fontSize: 12, color: fg }}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// ---------- Message flottant ----------
export function Toast() {
  const { reduceMotion } = useStore();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const v = useAnimatedValue(0);
  // Le texte reste affiché pendant la disparition (visible = false)
  const text = toast?.text ?? '';
  useEffect(() => {
    if (toast?.visible) {
      v.setValue(reduceMotion ? 1 : 0);
      if (!reduceMotion) Animated.spring(v, { toValue: 1, friction: 7, useNativeDriver: true }).start();
    } else {
      Animated.timing(v, { toValue: 0, duration: reduceMotion ? 0 : 200, useNativeDriver: true }).start();
    }
  }, [toast, v, reduceMotion]);
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      style={[
        styles.toast,
        { bottom: Math.max(insets.bottom, 12) + 76, opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] },
      ]}
    >
      <Text accessibilityRole="alert" style={{ fontFamily: F.semi, fontSize: 14, color: '#FFFFFF' }}>
        {text}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  nav: {
    flexDirection: 'row',
    gap: 6,
    paddingTop: 8,
    paddingHorizontal: 12,
    backgroundColor: C.surface,
    borderTopWidth: 1,
    borderTopColor: C.line,
  },
  toast: {
    position: 'absolute',
    left: 20,
    right: 20,
    zIndex: 25,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 16,
    backgroundColor: '#111827',
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 8 },
  },
});
