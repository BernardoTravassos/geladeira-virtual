import React, { useRef } from "react";
import { Animated, Pressable, PressableProps, StyleProp, ViewStyle } from "react-native";

/** Pressable que "afunda" com uma mola ao toque, no lugar do fade seco do TouchableOpacity. */
export default function Toque({ style, escala = 0.97, children, ...rest }: Omit<PressableProps, "style"> & { style?: StyleProp<ViewStyle>; escala?: number }) {
  const v = useRef(new Animated.Value(1)).current;
  const para = (x: number) => Animated.spring(v, { toValue: x, friction: 5, tension: 220, useNativeDriver: true }).start();
  return (
    <Pressable {...rest} onPressIn={(e) => { para(escala); rest.onPressIn?.(e); }} onPressOut={(e) => { para(1); rest.onPressOut?.(e); }}>
      <Animated.View style={[style, { transform: [{ scale: v }] }]}>{children as React.ReactNode}</Animated.View>
    </Pressable>
  );
}
