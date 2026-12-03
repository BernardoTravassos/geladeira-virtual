import { useCores } from "../theme/tema";
import type { Cores } from "../theme/colors";
import React, { useCallback, useMemo, useState } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { sombra } from "../theme/colors";
import { carregarRecompensas, PREMIOS, Recompensas, resgatarMarco } from "../utils/recompensas";

export default function RecompensasScreen({ navigation }: any) {
  const colors = useCores();
  const styles = useMemo(() => criarStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  const [dados, setDados] = useState<Recompensas | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [resgatando, setResgatando] = useState<number | null>(null);

  const carregar = useCallback(async () => {
    setDados(await carregarRecompensas());
    setCarregando(false);
  }, []);
  useFocusEffect(useCallback(() => { carregar(); }, [carregar]));

  async function resgatar(dias: number) {
    setResgatando(dias);
    await resgatarMarco(dias);
    await carregar();
    setResgatando(null);
  }

  const atual = dados?.sequenciaAtual ?? 0;
  const proximo = PREMIOS.find((p) => (dados?.melhorSequencia ?? 0) < p.dias);

  return (
    <View style={styles.tela}>
      <View style={styles.topo}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.voltar} accessibilityLabel="Voltar">
          <Feather name="arrow-left" size={20} color={colors.primary} />
        </TouchableOpacity>
        <Text style={styles.titulo}>Recompensas</Text>
      </View>
      <ScrollView contentContainerStyle={[styles.conteudo, { paddingBottom: 30 + insets.bottom }]} showsVerticalScrollIndicator={false}>
        {carregando ? (
          <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
        ) : !dados ? (
          <Text style={styles.aviso}>Não foi possível carregar suas recompensas agora. Confira a internet e volte aqui.</Text>
        ) : (
          <>
            <View style={styles.resumo}>
              <Text style={styles.fogo}>🔥</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.resumoNumero}>{atual} {atual === 1 ? "dia" : "dias"} seguidos</Text>
                <Text style={styles.resumoInfo}>
                  {proximo ? `Faltam ${Math.max(proximo.dias - atual, 0)} para "${proximo.titulo}". Melhor sequência: ${dados.melhorSequencia}.` : "Você conquistou todos os marcos!"}
                </Text>
              </View>
            </View>
            <Text style={styles.nota}>Conta como dia seguido registrar pelo menos uma refeição.</Text>

            {PREMIOS.map((p) => {
              const m = dados.marcos.find((x) => x.dias === p.dias);
              const conquistado = !!m?.conquistado;
              const resgatado = !!m?.resgatadoEm;
              const progresso = Math.min(Math.max(atual, dados.melhorSequencia) / p.dias, 1);
              return (
                <View key={p.dias} style={[styles.card, !conquistado && styles.cardBloqueado]}>
                  <View style={[styles.selo, { backgroundColor: conquistado ? p.cor : colors.fundoSuave }]}>
                    <Feather name={conquistado ? p.icone : "lock"} size={22} color={conquistado ? "#fff" : colors.textSecondary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.nome}>{p.titulo}</Text>
                    <Text style={styles.info}>{p.descricao}</Text>
                    <Text style={styles.premio}>{p.selo}{p.descontoEmBreve ? ` · ${p.descontoEmBreve} (em breve)` : ""}</Text>
                    {!conquistado && (
                      <View style={styles.trilha}><View style={[styles.barra, { width: `${progresso * 100}%` }]} /></View>
                    )}
                    {conquistado && !resgatado && (
                      <TouchableOpacity style={styles.botao} onPress={() => resgatar(p.dias)} disabled={resgatando !== null} accessibilityRole="button">
                        {resgatando === p.dias ? <ActivityIndicator color={colors.textoSobreMarca} /> : <Text style={styles.botaoTexto}>Resgatar</Text>}
                      </TouchableOpacity>
                    )}
                    {resgatado && <Text style={styles.resgatado}>✓ Resgatado</Text>}
                  </View>
                </View>
              );
            })}
            <Text style={styles.aviso}>Os descontos no plano chegam quando a assinatura estiver disponível; seus selos já contam.</Text>
          </>
        )}

        <Text style={styles.listaTitulo}>Lista de conquistas</Text>
        <View style={styles.lista}>
          {PREMIOS.map((p, i) => (
            <View key={p.dias} style={[styles.linha, i > 0 && styles.linhaBorda]}>
              <View style={[styles.seloPequeno, { backgroundColor: p.cor }]}>
                <Feather name={p.icone} size={18} color="#fff" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.linhaNome}>{p.titulo} · {p.selo}</Text>
                <Text style={styles.info}>{p.descricao}</Text>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const criarStyles = (colors: Cores) => StyleSheet.create({
  tela: { flex: 1, backgroundColor: colors.background },
  topo: { flexDirection: "row", alignItems: "center", gap: 12, paddingTop: 56, paddingHorizontal: 20, paddingBottom: 12 },
  voltar: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" },
  titulo: { fontSize: 22, fontWeight: "800", color: colors.textPrimary },
  conteudo: { padding: 20, gap: 12 },
  resumo: { flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: colors.primary, borderRadius: 20, padding: 18 },
  fogo: { fontSize: 38 },
  resumoNumero: { fontSize: 22, fontWeight: "800", color: colors.textoSobreMarca },
  resumoInfo: { fontSize: 13, color: colors.textoSobreMarca, opacity: 0.9, marginTop: 3 },
  nota: { fontSize: 12, color: colors.textSecondary, textAlign: "center" },
  card: { flexDirection: "row", gap: 14, backgroundColor: colors.surface, borderRadius: 18, borderWidth: 1, borderColor: colors.border, padding: 14, ...sombra },
  cardBloqueado: { opacity: 0.85 },
  selo: { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center" },
  nome: { fontSize: 16, fontWeight: "800", color: colors.textPrimary },
  info: { fontSize: 12, color: colors.textSecondary, marginTop: 3 },
  premio: { fontSize: 12, fontWeight: "700", color: colors.primary, marginTop: 6 },
  trilha: { height: 6, borderRadius: 3, backgroundColor: colors.trilha, marginTop: 8, overflow: "hidden" },
  barra: { height: 6, borderRadius: 3, backgroundColor: colors.primaryLight },
  botao: { alignSelf: "flex-start", backgroundColor: colors.botao, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 18, marginTop: 10, minWidth: 96, alignItems: "center" },
  botaoTexto: { color: colors.textoSobreMarca, fontWeight: "700" },
  resgatado: { color: colors.sucessoTexto, fontWeight: "700", marginTop: 8 },
  listaTitulo: { fontSize: 16, fontWeight: "800", color: colors.textPrimary, marginTop: 14 },
  lista: { backgroundColor: colors.surface, borderRadius: 18, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14 },
  linha: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 },
  linhaBorda: { borderTopWidth: 1, borderTopColor: colors.border },
  seloPequeno: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center" },
  linhaNome: { fontSize: 14, fontWeight: "700", color: colors.textPrimary },
  aviso: { textAlign: "center", fontSize: 12, color: colors.textSecondary, marginTop: 6 },
});
