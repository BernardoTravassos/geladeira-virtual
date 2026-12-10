import React, { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import Svg, { Defs, LinearGradient, Path, Stop } from "react-native-svg";
import { LinearGradient as Degrade } from "expo-linear-gradient";
import { useTema } from "../theme/tema";

/**
 * Fundo da tela com formas de comida (maçã e pão) em cores suaves que flutuam devagar.
 * Fica atrás de tudo (não recebe toques) e custa quase nada: só transform e opacidade.
 */
export default function FundoVivo() {
  const { escuro, cores } = useTema();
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

  const o = escuro ? 0.08 : 0.13;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Degrade colors={cores.fundo} locations={[0, 0.45, 1]} style={StyleSheet.absoluteFill} />
      <Animated.View style={[s.forma, { top: 260, right: -90, opacity: o, transform: [{ rotate: "14deg" }, { translateY: a.interpolate({ inputRange: [0, 1], outputRange: [0, 40] }) }, { translateX: a.interpolate({ inputRange: [0, 1], outputRange: [0, -30] }) }] }]}>
        <Svg width="100%" height="100%" viewBox="0 0 100 100">
          <Defs>
            <LinearGradient id="gMaca" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#FF9A5A" />
              <Stop offset="1" stopColor="#FF5C7A" />
            </LinearGradient>
          </Defs>
          <Path d="M50 30 C40 20 18 22 14 46 C10 70 28 92 40 92 C46 92 48 88 50 88 C52 88 54 92 60 92 C72 92 90 70 86 46 C82 22 60 20 50 30 Z" fill="url(#gMaca)" />
          <Path d="M50 30 C50 20 52 14 58 8" stroke="url(#gMaca)" strokeWidth={5} strokeLinecap="round" fill="none" />
          <Path d="M55 22 C60 8 76 8 82 14 C74 26 62 28 55 22 Z" fill="url(#gMaca)" />
        </Svg>
      </Animated.View>
      <Animated.View style={[s.forma, { top: 620, left: -100, opacity: o, transform: [{ rotate: "-10deg" }, { translateY: b.interpolate({ inputRange: [0, 1], outputRange: [0, -50] }) }] }]}>
        <Svg width="100%" height="100%" viewBox="0 0 100 100">
          <Defs>
            <LinearGradient id="gPao" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#38BDF8" />
              <Stop offset="1" stopColor="#8B5CF6" />
            </LinearGradient>
          </Defs>
          <Path d="M12 56 C2 40 16 20 50 20 C84 20 98 40 88 56 L86 80 C86 85 82 88 78 88 L22 88 C18 88 14 85 14 80 Z" fill="url(#gPao)" />
          <Path d="M32 34 L42 52 M50 32 L60 50 M68 34 L78 52" stroke="#fff" strokeOpacity={0.45} strokeWidth={4} strokeLinecap="round" />
        </Svg>
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  forma: { position: "absolute", width: 340, height: 340 },
});
