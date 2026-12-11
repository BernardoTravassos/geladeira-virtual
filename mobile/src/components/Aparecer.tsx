import React, { useCallback, useRef } from "react";
import { Animated, Easing, ViewStyle, StyleProp } from "react-native";
import { useFocusEffect } from "@react-navigation/native";

/** Entra deslizando de baixo com fade. `ordem` escalona os itens da lista (cascata). */
export default function Aparecer({ ordem = 0, base = 450, style, children }: { ordem?: number; base?: number; style?: StyleProp<ViewStyle>; children: React.ReactNode }) {
  const v = useRef(new Animated.Value(0)).current;
  const jaFoi = useRef(false);

  useFocusEffect(
    useCallback(() => {
      if (jaFoi.current) return; // só na primeira abertura; ao voltar a tela já está pronta
      jaFoi.current = true;
      Animated.timing(v, { toValue: 1, duration: 520, delay: base + Math.min(ordem, 8) * 70, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    }, [v, ordem, base]),
  );

  return (
    <Animated.View style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [22, 0] }) }] }]}>
      {children}
    </Animated.View>
  );
}
