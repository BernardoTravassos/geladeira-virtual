import React from "react";
import { StyleSheet, Text, View, type ViewStyle } from "react-native";

/** Bolinha vermelha com a quantidade de mensagens não lidas. Some quando é zero. */
export default function Selo({ total, style }: { total: number; style?: ViewStyle }) {
  if (!total) return null;
  return (
    <View style={[estilos.selo, style]} accessibilityLabel={`${total} mensagens não lidas`}>
      <Text style={estilos.texto}>{total > 9 ? "9+" : total}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  selo: { minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 5, backgroundColor: "#D6455D", alignItems: "center", justifyContent: "center" },
  texto: { color: "#fff", fontSize: 10, fontWeight: "800" },
});
