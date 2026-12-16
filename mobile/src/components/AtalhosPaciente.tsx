import React, { useEffect, useMemo, useState } from "react";
import { BackHandler, Pressable, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import IconePrancheta from "./IconePrancheta";
import Selo from "./Selo";
import { useCores } from "../theme/tema";
import type { Cores } from "../theme/colors";
import { sombra } from "../theme/colors";

export type Atalho = { icone: keyof typeof Feather.glyphMap; rotulo: string; onPress: () => void; selo?: number };

/** Balão no canto da ficha do paciente: toca e abre as ações em uma lista curta. */
export default function AtalhosPaciente({ atalhos }: { atalhos: Atalho[] }) {
  const colors = useCores();
  const styles = useMemo(() => criarStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  const [aberto, setAberto] = useState(false);
  const novas = atalhos.reduce((t, a) => t + (a.selo ?? 0), 0);

  useEffect(() => {
    if (!aberto) return;
    const s = BackHandler.addEventListener("hardwareBackPress", () => { setAberto(false); return true; });
    return () => s.remove();
  }, [aberto]);

  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      {aberto && <Pressable style={[StyleSheet.absoluteFill, styles.fundo]} onPress={() => setAberto(false)} accessibilityLabel="Fechar atalhos" />}
      <View pointerEvents="box-none" style={[styles.canto, { bottom: insets.bottom + 20 }]}>
        {aberto && (
          <View style={[styles.menu, sombra]}>
            {atalhos.map((a) => (
              <TouchableOpacity key={a.rotulo} style={styles.item} accessibilityRole="button" onPress={() => { setAberto(false); a.onPress(); }}>
                <Feather name={a.icone} size={16} color={colors.primary} />
                <Text style={styles.rotulo}>{a.rotulo}</Text>
                <Selo total={a.selo ?? 0} />
              </TouchableOpacity>
            ))}
          </View>
        )}
        <TouchableOpacity
          style={[styles.balao, sombra]}
          activeOpacity={0.85}
          onPress={() => setAberto((v) => !v)}
          accessibilityRole="button"
          accessibilityLabel="Atalhos do paciente: mensagens e reunião"
          accessibilityState={{ expanded: aberto }}
        >
          {aberto ? <Feather name="x" size={24} color="#fff" /> : <IconePrancheta />}
          {!aberto && <Selo total={novas} style={styles.selo} />}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const criarStyles = (colors: Cores) =>
  StyleSheet.create({
    fundo: { backgroundColor: "rgba(27,27,27,0.25)" },
    canto: { position: "absolute", right: 16, alignItems: "flex-end", gap: 10 },
    menu: { backgroundColor: colors.surface, borderRadius: 18, borderWidth: 1, borderColor: colors.border, paddingVertical: 6 },
    item: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingVertical: 12 },
    rotulo: { fontSize: 14, fontWeight: "700", color: colors.textPrimary },
    balao: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
    selo: { position: "absolute", top: -3, right: -3 },
  });
