import FundoVivo from "../components/FundoVivo";
import { useCores } from "../theme/tema";
import { vidro, type Cores } from "../theme/colors";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { View, Text, StyleSheet, FlatList, TextInput, TouchableOpacity, ActivityIndicator, Animated, Easing, RefreshControl } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Toque from "../components/Toque";
import AvatarNutri from "../components/AvatarNutri";
import Estrelas from "../components/Estrelas";
import { listarNutricionistas, ResumoNutri } from "../services/diretorio";

/** Entra deslizando e aparecendo, escalonado pela posição na lista. */
function Entrada({ i, children }: { i: number; children: React.ReactNode }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 420, delay: Math.min(i, 8) * 60, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [v, i]);
  return <Animated.View style={{ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }] }}>{children}</Animated.View>;
}

/** Lista dos nutricionistas cadastrados, do mais bem avaliado ao menos. */
export default function NutricionistasScreen({ navigation }: any) {
  const colors = useCores();
  const styles = useMemo(() => criarStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  const [itens, setItens] = useState<ResumoNutri[]>([]);
  const [busca, setBusca] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [atualizando, setAtualizando] = useState(false);
  const [erro, setErro] = useState("");

  const carregar = useCallback(async (q: string) => {
    try {
      setItens(await listarNutricionistas(q));
      setErro("");
    } catch {
      setErro("Não foi possível carregar os nutricionistas. Puxe para tentar de novo.");
    } finally {
      setCarregando(false);
      setAtualizando(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { carregar(busca); }, [carregar])); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { // espera a pessoa parar de digitar
    const t = setTimeout(() => carregar(busca), 350);
    return () => clearTimeout(t);
  }, [busca, carregar]);

  return (
    <View style={styles.tela}>
      <FundoVivo />
      <View style={styles.topo}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.voltar} accessibilityLabel="Voltar">
          <Feather name="arrow-left" size={20} color={colors.primary} />
        </TouchableOpacity>
        <Text style={styles.titulo}>Nutricionistas</Text>
      </View>
      <View style={styles.busca}>
        <Feather name="search" size={16} color={colors.textSecondary} />
        <TextInput style={styles.campo} placeholder="Buscar por nome" placeholderTextColor={colors.textSecondary} value={busca} onChangeText={setBusca} autoCorrect={false} returnKeyType="search" />
        {!!busca && <TouchableOpacity onPress={() => setBusca("")} hitSlop={10} accessibilityLabel="Limpar busca"><Feather name="x" size={16} color={colors.textSecondary} /></TouchableOpacity>}
      </View>

      <FlatList
        data={itens}
        keyExtractor={(n) => n.id}
        contentContainerStyle={[styles.lista, { paddingBottom: 30 + insets.bottom }]}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={atualizando} onRefresh={() => { setAtualizando(true); carregar(busca); }} />}
        ListEmptyComponent={carregando ? <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} /> : (
          <Text style={styles.vazio}>{erro || (busca ? "Nenhum nutricionista com esse nome." : "Ainda não há nutricionistas cadastrados.")}</Text>
        )}
        renderItem={({ item: n, index }) => (
          <Entrada i={index}>
            <Toque style={styles.card} escala={0.98} onPress={() => navigation.navigate("NutriPerfil", { id: n.id })} accessibilityRole="button" accessibilityLabel={`Ver perfil de ${n.nome}`}>
              <AvatarNutri nome={n.nome} url={n.fotoUrl} tamanho={68} />
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={styles.nome} numberOfLines={1}>{n.nome}</Text>
                <Text style={styles.crn}>{n.crn}</Text>
                <View style={styles.linhaNota}>
                  {n.nota != null ? (
                    <>
                      <Estrelas nota={n.nota} tamanho={14} />
                      <Text style={styles.notaTxt}>{n.nota.toLocaleString("pt-BR", { minimumFractionDigits: 1 })}</Text>
                      <Text style={styles.sub}>({n.avaliacoes})</Text>
                    </>
                  ) : <Text style={styles.sub}>Ainda sem avaliações</Text>}
                </View>
                {!!n.descricao && <Text style={styles.desc} numberOfLines={2}>{n.descricao}</Text>}
                <View style={styles.chip}><Feather name="users" size={11} color={colors.primary} /><Text style={styles.chipTxt}>{n.atendidos} {n.atendidos === 1 ? "pessoa atendida" : "pessoas atendidas"}</Text></View>
              </View>
              <Feather name="chevron-right" size={18} color={colors.textSecondary} />
            </Toque>
          </Entrada>
        )}
      />
    </View>
  );
}

const criarStyles = (c: Cores) => StyleSheet.create({
  tela: { flex: 1, backgroundColor: c.background },
  topo: { flexDirection: "row", alignItems: "center", gap: 12, paddingTop: 56, paddingHorizontal: 20, paddingBottom: 12 },
  voltar: { width: 36, height: 36, borderRadius: 18, ...vidro(c), alignItems: "center", justifyContent: "center" },
  titulo: { fontSize: 22, fontWeight: "800", color: c.textPrimary },
  busca: { flexDirection: "row", alignItems: "center", gap: 8, marginHorizontal: 20, marginBottom: 8, paddingHorizontal: 14, height: 44, borderRadius: 22, ...vidro(c) },
  campo: { flex: 1, color: c.textPrimary, fontSize: 14 },
  lista: { padding: 20, gap: 12 },
  card: { flexDirection: "row", alignItems: "center", gap: 14, ...vidro(c), borderRadius: 24, padding: 14 },
  nome: { fontSize: 16, fontWeight: "800", color: c.textPrimary },
  crn: { fontSize: 11.5, color: c.textSecondary },
  linhaNota: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2 },
  notaTxt: { fontSize: 13, fontWeight: "800", color: c.textPrimary },
  sub: { fontSize: 12, color: c.textSecondary },
  desc: { fontSize: 12.5, color: c.textSecondary, lineHeight: 17, marginTop: 2 },
  chip: { flexDirection: "row", alignItems: "center", gap: 5, alignSelf: "flex-start", backgroundColor: c.verdeSuave, borderRadius: 10, paddingHorizontal: 9, paddingVertical: 4, marginTop: 4 },
  chipTxt: { fontSize: 11, fontWeight: "700", color: c.primary },
  vazio: { textAlign: "center", color: c.textSecondary, marginTop: 40, fontSize: 13 },
});
