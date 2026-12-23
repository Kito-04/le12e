// Animation d'accueil : le maillot monte, le « 12 » apparaît, puis le nom.
import React, { useEffect } from 'react';
import { Animated, Easing, StyleSheet, useAnimatedValue } from 'react-native';
import { useStore } from './store';
import { F } from './theme';
import { Jersey } from './ui';

export function Splash({ onDone }: { onDone: () => void }) {
  const { heart, reduceMotion } = useStore();
  const shirt = useAnimatedValue(0);
  const title = useAnimatedValue(0);
  const tag = useAnimatedValue(0);
  const out = useAnimatedValue(1);

  useEffect(() => {
    if (reduceMotion) {
      const id = setTimeout(onDone, 600);
      shirt.setValue(1);
      title.setValue(1);
      tag.setValue(1);
      return () => clearTimeout(id);
    }
    const anim = Animated.sequence([
      Animated.spring(shirt, { toValue: 1, friction: 6, tension: 60, useNativeDriver: true }),
      Animated.parallel([
        Animated.timing(title, { toValue: 1, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        Animated.timing(tag, { toValue: 1, duration: 500, delay: 250, useNativeDriver: true }),
      ]),
      Animated.delay(550),
      Animated.timing(out, { toValue: 0, duration: 350, useNativeDriver: true }),
    ]);
    anim.start(({ finished }) => finished && onDone());
    return () => anim.stop();
  }, [shirt, title, tag, out, onDone, reduceMotion]);

  return (
    <Animated.View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, styles.wrap, { backgroundColor: heart.bg, opacity: out }]}>
      <Animated.View
        style={{
          opacity: shirt,
          transform: [
            { translateY: shirt.interpolate({ inputRange: [0, 1], outputRange: [60, 0] }) },
            { rotate: shirt.interpolate({ inputRange: [0, 1], outputRange: ['-12deg', '0deg'] }) },
            { scale: shirt.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) },
          ],
        }}
      >
        <Jersey size={150} color={heart.ink} number={heart.bg} />
      </Animated.View>
      <Animated.Text
        style={{
          fontFamily: F.cond,
          fontSize: 60,
          lineHeight: 66,
          color: heart.ink,
          textTransform: 'uppercase',
          opacity: title,
          transform: [{ translateY: title.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }],
        }}
      >
        Le 12<Animated.Text style={{ fontSize: 32 }}>e</Animated.Text>
      </Animated.Text>
      <Animated.Text style={{ fontFamily: F.semi, fontSize: 15, color: heart.soft, opacity: tag }}>Le joueur en plus, c’est toi.</Animated.Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { zIndex: 30, alignItems: 'center', justifyContent: 'center', gap: 14 },
});
