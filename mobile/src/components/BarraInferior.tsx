import { useTema } from "../theme/tema";
import type { Cores } from "../theme/colors";
import React, { useEffect, useRef, useMemo } from "react";
import { Animated, Easing, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { vidro, LARANJA } from "../theme/colors";
import { barraVisivel, mostrarBarra } from "../utils/barraInferior";

export type AbaAtiva = "Home" | "Treino" | "Historico" | "Perfil";

type Props = {
  ativa: AbaAtiva;
  /** Toque no botão da câmera. Fora da Home, o padrão é voltar à Home já pedindo a câmera. */
  onCamera?: () => void;
};

const ITENS: { chave: AbaAtiva; rotulo: string; lado: "esq" | "dir" }[] = [
  { chave: "Home", rotulo: "Início", lado: "esq" },
  { chave: "Treino", rotulo: "Treino", lado: "esq" },
  { chave: "Historico", rotulo: "Histórico", lado: "dir" },
  { chave: "Perfil", rotulo: "Perfil", lado: "dir" },
];

function Icone({ chave, cor }: { chave: AbaAtiva; cor: string }) {
  if (chave === "Treino") return <MaterialCommunityIcons name="dumbbell" size={22} color={cor} />;
  const nome = chave === "Home" ? "home" : chave === "Historico" ? "bar-chart-2" : "user";
  return <Feather name={nome} size={21} color={cor} />;
}

/**
 * Barra inferior flutuante: uma "pílula" branca solta da borda, com as quatro
 * áreas do app e o botão da câmera em destaque no meio (degradê laranja, anel
 * e um pulso suave que chama a atenção para a ação principal).
 */
export default function BarraInferior({ ativa, onCamera }: Props) {
  const { cores: colors, escuro } = useTema();
  const styles = useMemo(() => criarStyles(colors, escuro), [colors, escuro]);
  const navegacao = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const pulso = useRef(new Animated.Value(0)).current;
  // Toda tela que abre mostra a barra, mesmo que a anterior a tenha deixado escondida.
  useFocusEffect(React.useCallback(() => { mostrarBarra(); }, []));

  useEffect(() => {
    const laco = Animated.loop(
      Animated.sequence([
        Animated.timing(pulso, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(pulso, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    laco.start();
    return () => laco.stop();
  }, [pulso]);

  function ir(chave: AbaAtiva) {
    if (chave === ativa) return;
    if (chave === "Historico") navegacao.navigate("Historico", { periodo: "semana" });
    else navegacao.navigate(chave);
  }

  function camera() {
    if (onCamera) onCamera();
    else navegacao.navigate("Home", { camera: Date.now() });
  }

  const aba = (item: (typeof ITENS)[number]) => {
    const ligada = item.chave === ativa;
    const cor = ligada ? colors.primary : colors.textSecondary;
    return (
      <TouchableOpacity
        key={item.chave}
        style={styles.aba}
        activeOpacity={0.7}
        onPress={() => ir(item.chave)}
        accessibilityRole="tab"
        accessibilityState={{ selected: ligada }}
        accessibilityLabel={item.rotulo}
      >
        <View style={styles.bolha}>
          <Icone chave={item.chave} cor={cor} />
        </View>
        <Text style={[styles.rotulo, ligada && styles.rotuloLigado]}>{item.rotulo}</Text>
      </TouchableOpacity>
    );
  };

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[
        styles.area,
        { bottom: 10 + insets.bottom },
        // Desliza para baixo da tela (a barra, o botão da câmera que sobressai e a margem) e some.
        { transform: [{ translateY: barraVisivel.interpolate({ inputRange: [0, 1], outputRange: [150 + insets.bottom, 0] }) }] },
      ]}
    >
      <View style={styles.barra}>
        <View style={styles.lado}>{ITENS.filter((i) => i.lado === "esq").map(aba)}</View>
        <View style={styles.vao} />
        <View style={styles.lado}>{ITENS.filter((i) => i.lado === "dir").map(aba)}</View>
      </View>

      <Animated.View
        style={[
          styles.fabCaixa,
          { transform: [{ scale: pulso.interpolate({ inputRange: [0, 1], outputRange: [1, 1.07] }) }] },
        ]}
        pointerEvents="box-none"
      >
        <TouchableOpacity activeOpacity={0.85} onPress={camera} accessibilityRole="button" accessibilityLabel="Tirar foto da geladeira">
          <LinearGradient colors={escuro ? ["#3A1A0A", "#1C0F08"] : colors.acao} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.fab}>
            <Feather name="camera" size={26} color={escuro ? "#FFB066" : "#fff"} />
          </LinearGradient>
        </TouchableOpacity>
      </Animated.View>
    </Animated.View>
  );
}

const criarStyles = (colors: Cores, escuro: boolean) => StyleSheet.create({
  area: { position: "absolute", left: 14, right: 14, alignItems: "center" },
  barra: {
    flexDirection: "row",
    alignItems: "center",
    width: "100%",
    height: 70,
    borderRadius: 35,
    paddingHorizontal: 8,
    ...vidro(colors),
    // Um pouco translúcida: dá para perceber o conteúdo passando atrás, sem atrapalhar a leitura
    // (não há desfoque nativo, então não vai muito além disso).
    backgroundColor: escuro ? "rgba(14,34,31,0.86)" : "rgba(255,255,255,0.84)",
  },
  lado: { flex: 1, flexDirection: "row", justifyContent: "space-around" },
  vao: { width: 78 },
  aba: { alignItems: "center", gap: 2, minWidth: 56, paddingVertical: 4 },
  bolha: { width: 44, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  bolhaLigada: { backgroundColor: colors.verdeSuave },
  rotulo: { fontSize: 10, fontWeight: "600", color: colors.textSecondary },
  rotuloLigado: { color: colors.primary, fontWeight: "800" },
  fabCaixa: { position: "absolute", top: -26, alignItems: "center", justifyContent: "center" },
  fab: {
    width: 66,
    height: 66,
    borderRadius: 33,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: escuro ? LARANJA : "#FFFFFF",
    boxShadow: escuro ? "0px 0px 20px rgba(255,138,42,0.65)" : "0px 8px 20px rgba(232,93,4,0.45)",
  },
});
