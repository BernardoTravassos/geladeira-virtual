import React, { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useTema } from "../theme/tema";

/**
 * Fundo da tela com manchas de cor suaves que flutuam devagar.
 * Fica atrás de tudo (não recebe toques) e custa quase nada: só transform e opacidade.
 */
export default function FundoVivo() {
  const { escuro } = useTema();
  const a = useRef(new Animated.Value(0)).current;
  const b = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const laco = (v: Animated.Value, ms: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(v, { toValue: 1, duration: ms, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          Animated.timing(v, { toValue: 0, duration: ms, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        ]),
      );
    const x = laco(a, 7000);
    const y = laco(b, 9000);
    x.start();
    y.start();
    return () => { x.stop(); y.stop(); };
  }, [a, b]);

  const o = escuro ? 0.16 : 0.22;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Animated.View style={[s.mancha, { top: 260, right: -140, opacity: o, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [0, 40] }) }, { translateX: a.interpolate({ inputRange: [0, 1], outputRange: [0, -30] }) }] }]}>
        <LinearGradient colors={["#FF9A5A", "#FF5C7A"]} style={s.cheia} />
      </Animated.View>
      <Animated.View style={[s.mancha, { top: 620, left: -160, opacity: o, transform: [{ translateY: b.interpolate({ inputRange: [0, 1], outputRange: [0, -50] }) }] }]}>
        <LinearGradient colors={["#38BDF8", "#8B5CF6"]} style={s.cheia} />
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  mancha: { position: "absolute", width: 320, height: 320, borderRadius: 160, overflow: "hidden" },
  cheia: { flex: 1 },
});
