import React from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";

const OURO = "#F5A623";

/** Estrelas de 1 a 5. Com `onMudar`, vira seletor de nota. */
export default function Estrelas({ nota, tamanho = 16, onMudar }: { nota: number; tamanho?: number; onMudar?: (n: number) => void }) {
  return (
    <View style={{ flexDirection: "row", gap: onMudar ? 8 : 2 }} accessibilityLabel={`Nota ${nota} de 5`}>
      {[1, 2, 3, 4, 5].map((n) => {
        const cheia = nota >= n - 0.25;
        const meia = !cheia && nota >= n - 0.75;
        const icone = <MaterialCommunityIcons name={cheia ? "star" : meia ? "star-half-full" : "star-outline"} size={tamanho} color={cheia || meia ? OURO : "#B7C4BE"} />;
        return onMudar ? (
          <TouchableOpacity key={n} onPress={() => onMudar(n)} hitSlop={6} accessibilityRole="button" accessibilityLabel={`${n} estrelas`}>{icone}</TouchableOpacity>
        ) : <View key={n}>{icone}</View>;
      })}
    </View>
  );
}
