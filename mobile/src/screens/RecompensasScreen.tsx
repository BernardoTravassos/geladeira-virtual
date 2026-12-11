import FundoVivo from "../components/FundoVivo";
import { useCores, useTema } from "../theme/tema";
import type { Cores } from "../theme/colors";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Animated, Easing, useWindowDimensions } from "react-native";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import Svg, { Path } from "react-native-svg";
import { useFocusEffect } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { vidro } from "../theme/colors";
import { carregarRecompensas, PREMIOS, Recompensas, resgatarMarco } from "../utils/recompensas";

type Icone = keyof typeof MaterialCommunityIcons.glyphMap;
type No = { dias: number; icone: Icone; cor: string; marco: boolean };

// Os marcos (7, 30, 90, 365) vêm do servidor; os pontos entre eles são só o caminho até lá.
const ETAPAS: { dias: number; icone: Icone; marco?: boolean }[] = [
  { dias: 1, icone: "sprout" }, { dias: 3, icone: "leaf" }, { dias: 5, icone: "food-apple" },
  { dias: 7, icone: "medal", marco: true },
  { dias: 10, icone: "water" }, { dias: 14, icone: "fire" }, { dias: 21, icone: "run-fast" },
  { dias: 30, icone: "shield-star", marco: true },
  { dias: 45, icone: "heart" }, { dias: 60, icone: "lightning-bolt" },
  { dias: 90, icone: "star-circle", marco: true },
  { dias: 180, icone: "trophy" }, { dias: 270, icone: "diamond-stone" },
  { dias: 365, icone: "crown", marco: true },
];

const corDoMarco = (dias: number) => (PREMIOS.find((p) => p.dias >= dias) ?? PREMIOS[PREMIOS.length - 1]).cor;
const NOS: No[] = ETAPAS.map((e) => ({ dias: e.dias, icone: e.icone, marco: !!e.marco, cor: corDoMarco(e.dias) }));

/** Escurece uma cor "#RRGGBB" para a "borda de baixo" que dá o efeito 3D dos botões. */
function escurecer(hex: string, f = 0.72) {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.round(v * f).toString(16).padStart(2, "0");
  return `#${c((n >> 16) & 255)}${c((n >> 8) & 255)}${c(n & 255)}`;
}

const ALTURA_PONTO = 96;
const ALTURA_MARCO = 150;

export default function RecompensasScreen({ navigation }: any) {
  const colors = useCores();
  const { escuro } = useTema();
  const styles = useMemo(() => criarStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [dados, setDados] = useState<Recompensas | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [resgatando, setResgatando] = useState<number | null>(null);
  const [aberto, setAberto] = useState<number | null>(null);

  const pulso = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const laco = Animated.loop(Animated.sequence([
      Animated.timing(pulso, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(pulso, { toValue: 0, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    laco.start();
    return () => laco.stop();
  }, [pulso]);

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
  const melhor = dados?.melhorSequencia ?? 0;
  const marcoDe = (dias: number) => dados?.marcos.find((m) => m.dias === dias);
  const feito = (n: No) => n.dias <= atual || (n.marco && !!marcoDe(n.dias)?.conquistado);
  const alvo = NOS.findIndex((n) => !feito(n)); // o próximo ponto da trilha (-1 = tudo conquistado)

  // Geometria: os pontos serpenteiam em curva, como a trilha do Duolingo.
  const largura = width - 40;
  const geo = useMemo(() => {
    let y = 70;
    return NOS.map((n, i) => {
      const x = largura / 2 + Math.sin(i * 1.05) * largura * 0.27;
      const p = { x, y };
      y += n.marco ? ALTURA_MARCO : ALTURA_PONTO;
      return p;
    });
  }, [largura]);
  const altura = (geo[geo.length - 1]?.y ?? 0) + 110;

  const trecho = (a: number, b: number) => {
    const p = geo[a], q = geo[b], m = (q.y - p.y) / 2;
    return `C ${p.x} ${p.y + m} ${q.x} ${q.y - m} ${q.x} ${q.y}`;
  };
  const caminhoTodo = geo.length ? `M ${geo[0].x} ${geo[0].y} ` + geo.slice(1).map((_, i) => trecho(i, i + 1)).join(" ") : "";
  // Parte já percorrida: vai até o último ponto alcançado pela sequência atual.
  let ultimoFeito = -1;
  NOS.forEach((n, i) => { if (n.dias <= atual) ultimoFeito = i; });
  const caminhoFeito = ultimoFeito > 0 ? `M ${geo[0].x} ${geo[0].y} ` + Array.from({ length: ultimoFeito }, (_, i) => trecho(i, i + 1)).join(" ") : "";

  const proximoMarco = PREMIOS.find((p) => p.dias > atual);

  return (
    <View style={styles.tela}>
      <FundoVivo />
      <View style={styles.topo}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.voltar} accessibilityLabel="Voltar">
          <Feather name="arrow-left" size={20} color={colors.primary} />
        </TouchableOpacity>
        <Text style={styles.titulo}>Recompensas</Text>
      </View>

      <ScrollView contentContainerStyle={[styles.conteudo, { paddingBottom: 40 + insets.bottom }]} showsVerticalScrollIndicator={false}>
        {carregando ? (
          <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
        ) : !dados ? (
          <Text style={styles.aviso}>Não foi possível carregar suas recompensas agora. Confira a internet e volte aqui.</Text>
        ) : (
          <>
            <View style={styles.resumo}>
              <View style={styles.chama}><MaterialCommunityIcons name="fire" size={34} color="#FF8A2A" /></View>
              <View style={{ flex: 1 }}>
                <Text style={styles.resumoNumero}>{atual} {atual === 1 ? "dia" : "dias"} seguidos</Text>
                <Text style={styles.resumoInfo}>
                  {proximoMarco ? `Faltam ${proximoMarco.dias - atual} para "${proximoMarco.titulo}"` : "Você conquistou todos os marcos!"}
                </Text>
                <Text style={styles.resumoMelhor}>Melhor sequência: {melhor}</Text>
              </View>
            </View>
            {dados.local && <Text style={styles.avisoLocal}>Sem conexão com o servidor de prêmios: mostrando a sequência dos registros deste aparelho. O resgate volta quando o servidor responder.</Text>}
            <Text style={styles.nota}>Conta como dia seguido registrar pelo menos uma refeição.</Text>

            <View style={{ height: altura, width: largura, alignSelf: "center" }}>
              <Svg width={largura} height={altura} style={StyleSheet.absoluteFill}>
                <Path d={caminhoTodo} stroke={colors.eixo} strokeWidth={9} strokeLinecap="round" strokeDasharray="1 16" fill="none" />
                {!!caminhoFeito && <Path d={caminhoFeito} stroke={colors.primaryLight} strokeWidth={9} strokeLinecap="round" fill="none" />}
              </Svg>

              {NOS.map((n, i) => {
                const { x, y } = geo[i];
                const ok = feito(n);
                const eAlvo = i === alvo;
                const m = n.marco ? marcoDe(n.dias) : undefined;
                const premio = n.marco ? PREMIOS.find((p) => p.dias === n.dias) : undefined;
                const podeResgatar = !!m?.conquistado && !m?.resgatadoEm;
                const tam = n.marco ? 84 : 62;
                const cor = ok ? n.cor : escuro ? "#223A36" : "#DDE9E4";
                const borda = ok ? escurecer(n.cor) : escuro ? "#162A27" : "#C3D3CC";
                return (
                  <View key={n.dias} style={{ position: "absolute", left: x - 70, top: y - tam / 2, width: 140, alignItems: "center" }}>
                    {eAlvo && (
                      <Animated.View style={[styles.balao, { transform: [{ translateY: pulso.interpolate({ inputRange: [0, 1], outputRange: [0, -5] }) }] }]}>
                        <Text style={styles.balaoTxt}>{n.dias - atual === 1 ? "Falta 1 dia" : `Faltam ${n.dias - atual} dias`}</Text>
                        <View style={styles.balaoSeta} />
                      </Animated.View>
                    )}
                    <TouchableOpacity activeOpacity={0.85} onPress={() => n.marco && setAberto(aberto === n.dias ? null : n.dias)} disabled={!n.marco} accessibilityRole="button" accessibilityLabel={n.marco ? `${premio?.titulo}, ${n.dias} dias` : `Dia ${n.dias}`}>
                      {eAlvo && (
                        <Animated.View style={[styles.aura, { width: tam + 22, height: tam + 22, borderRadius: (tam + 22) / 2, borderColor: n.cor, opacity: pulso.interpolate({ inputRange: [0, 1], outputRange: [0.9, 0.25] }), transform: [{ scale: pulso.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] }) }] }]} />
                      )}
                      <View style={[styles.no, { width: tam, height: tam, borderRadius: tam / 2, backgroundColor: cor, borderBottomColor: borda, borderBottomWidth: n.marco ? 8 : 6 }, podeResgatar && { boxShadow: `0px 0px 22px ${n.cor}` }]}>
                        {ok || eAlvo
                          ? <MaterialCommunityIcons name={n.icone} size={n.marco ? 40 : 28} color={ok ? "#fff" : n.cor} />
                          : <MaterialCommunityIcons name="lock" size={n.marco ? 28 : 20} color={colors.textSecondary} />}
                        {ok && !n.marco && <View style={styles.check}><Feather name="check" size={11} color="#fff" /></View>}
                      </View>
                      {podeResgatar && <View style={styles.presente}><MaterialCommunityIcons name="gift" size={16} color="#fff" /></View>}
                    </TouchableOpacity>
                    <Text style={[styles.rotuloNo, n.marco && { fontWeight: "800", color: colors.textPrimary }]}>
                      {n.marco ? premio?.titulo : `Dia ${n.dias}`}
                    </Text>
                    {n.marco && <Text style={styles.rotuloDias}>{n.dias} dias</Text>}
                  </View>
                );
              })}
            </View>

            <Text style={styles.aviso}>Toque em um prêmio grande para ver os detalhes. Os descontos no plano chegam quando a assinatura estiver disponível; seus selos já contam.</Text>
          </>
        )}
      </ScrollView>
    {dados && aberto !== null && (() => {
              const p = PREMIOS.find((x) => x.dias === aberto)!;
              const m = marcoDe(p.dias);
              const conquistado = !!m?.conquistado;
              const resgatado = !!m?.resgatadoEm;
              const progresso = Math.min(Math.max(atual, melhor) / p.dias, 1);
              return (
                <View style={[styles.detalhe, styles.detalheFixo, { bottom: 14 + insets.bottom }]}>
                  <View style={[styles.seloDet, { backgroundColor: conquistado ? p.cor : colors.fundoSuave }]}>
                    <Feather name={conquistado ? p.icone : "lock"} size={22} color={conquistado ? "#fff" : colors.textSecondary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.detNome}>{p.titulo} · {p.selo}</Text>
                    <Text style={styles.detInfo}>{p.descricao}</Text>
                    {!!p.descontoEmBreve && <Text style={styles.detPremio}>{p.descontoEmBreve} (em breve)</Text>}
                    {!conquistado && <View style={styles.barraFundo}><View style={[styles.barra, { width: `${progresso * 100}%` }]} /></View>}
                    {conquistado && !resgatado && !dados.local && (
                      <TouchableOpacity style={styles.botao} onPress={() => resgatar(p.dias)} disabled={resgatando !== null} accessibilityRole="button">
                        {resgatando === p.dias ? <ActivityIndicator color={colors.textoSobreMarca} /> : <Text style={styles.botaoTexto}>Resgatar</Text>}
                      </TouchableOpacity>
                    )}
                    {resgatado && <Text style={styles.resgatado}>✓ Resgatado</Text>}
                  </View>
                  <TouchableOpacity onPress={() => setAberto(null)} hitSlop={10} accessibilityLabel="Fechar"><Feather name="x" size={18} color={colors.textSecondary} /></TouchableOpacity>
                </View>
              );
            })()}
    </View>
  );
}

const criarStyles = (c: Cores) => StyleSheet.create({
  tela: { flex: 1, backgroundColor: c.background },
  topo: { flexDirection: "row", alignItems: "center", gap: 12, paddingTop: 56, paddingHorizontal: 20, paddingBottom: 12 },
  voltar: { width: 36, height: 36, borderRadius: 18, ...vidro(c), alignItems: "center", justifyContent: "center" },
  titulo: { fontSize: 22, fontWeight: "800", color: c.textPrimary },
  conteudo: { padding: 20, gap: 12 },
  resumo: { flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: c.primary, borderRadius: 24, padding: 18 },
  chama: { width: 56, height: 56, borderRadius: 28, backgroundColor: "rgba(255,255,255,0.92)", alignItems: "center", justifyContent: "center" },
  resumoNumero: { fontSize: 22, fontWeight: "800", color: c.textoSobreMarca },
  resumoInfo: { fontSize: 13, color: c.textoSobreMarca, opacity: 0.92, marginTop: 3 },
  resumoMelhor: { fontSize: 11.5, color: c.textoSobreMarca, opacity: 0.75, marginTop: 3 },
  avisoLocal: { fontSize: 12, color: c.avisoTexto, backgroundColor: c.avisoFundo, borderRadius: 12, padding: 10, textAlign: "center" },
  nota: { fontSize: 12, color: c.textSecondary, textAlign: "center" },
  no: { alignItems: "center", justifyContent: "center" },
  aura: { position: "absolute", top: -11, left: -11, borderWidth: 3 },
  check: { position: "absolute", right: -2, top: -2, width: 20, height: 20, borderRadius: 10, backgroundColor: c.primary, borderWidth: 2, borderColor: c.background, alignItems: "center", justifyContent: "center" },
  presente: { position: "absolute", right: -6, top: -6, width: 28, height: 28, borderRadius: 14, backgroundColor: "#E85D04", borderWidth: 2, borderColor: c.background, alignItems: "center", justifyContent: "center" },
  rotuloNo: { fontSize: 11.5, fontWeight: "600", color: c.textSecondary, marginTop: 8 },
  rotuloDias: { fontSize: 11, color: c.textSecondary },
  balao: { position: "absolute", top: -38, alignSelf: "center", backgroundColor: c.surface, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 6, borderWidth: 1.5, borderColor: c.primaryLight, zIndex: 5 },
  balaoTxt: { fontSize: 12, fontWeight: "800", color: c.primary },
  balaoSeta: { position: "absolute", bottom: -7, alignSelf: "center", width: 12, height: 12, backgroundColor: c.surface, borderRightWidth: 1.5, borderBottomWidth: 1.5, borderColor: c.primaryLight, transform: [{ rotate: "45deg" }] },
  detalhe: { flexDirection: "row", gap: 14, ...vidro(c), borderRadius: 20, padding: 16 },
  detalheFixo: { position: "absolute", left: 16, right: 16, backgroundColor: c.surface, boxShadow: "0px 8px 28px rgba(0,0,0,0.25)" },
  seloDet: { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center" },
  detNome: { fontSize: 15, fontWeight: "800", color: c.textPrimary },
  detInfo: { fontSize: 12, color: c.textSecondary, marginTop: 3 },
  detPremio: { fontSize: 12, fontWeight: "700", color: c.primary, marginTop: 6 },
  barraFundo: { height: 6, borderRadius: 3, backgroundColor: c.trilha, marginTop: 8, overflow: "hidden" },
  barra: { height: 6, borderRadius: 3, backgroundColor: c.primaryLight },
  botao: { alignSelf: "flex-start", backgroundColor: c.botao, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 18, marginTop: 10, minWidth: 96, alignItems: "center" },
  botaoTexto: { color: c.textoSobreMarca, fontWeight: "700" },
  resgatado: { color: c.sucessoTexto, fontWeight: "700", marginTop: 8 },
  aviso: { textAlign: "center", fontSize: 12, color: c.textSecondary, marginTop: 6 },
});
