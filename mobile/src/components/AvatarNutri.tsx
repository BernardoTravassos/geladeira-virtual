import React from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

/** Foto de perfil do nutricionista; sem foto, mostra as iniciais sobre um degradê. */
export default function AvatarNutri({ nome, url, tamanho }: { nome: string; url: string | null; tamanho: number }) {
  const iniciais = nome.replace(/^(dr|dra)\.?\s+/i, "").split(" ").filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join("");
  const caixa = { width: tamanho, height: tamanho, borderRadius: tamanho / 2 };
  if (url) return <Image source={{ uri: url }} style={[caixa, st.img]} accessibilityLabel={`Foto de ${nome}`} />;
  return (
    <LinearGradient colors={["#19C98B", "#1289B8"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[caixa, st.centro]}>
      <Text style={{ color: "#fff", fontWeight: "800", fontSize: tamanho * 0.38 }}>{iniciais || "N"}</Text>
    </LinearGradient>
  );
}

const st = StyleSheet.create({
  img: { backgroundColor: "#cfe9df" },
  centro: { alignItems: "center", justifyContent: "center" },
});
