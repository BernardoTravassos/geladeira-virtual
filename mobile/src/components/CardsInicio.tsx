import React, { useCallback, useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { useCores } from "../theme/tema";
import { vidro, type Cores } from "../theme/colors";
import Toque from "./Toque";
import { lerSaudeDoDia, formatarDuracao, SaudeDoDia } from "../utils/saude";
import { carregarRecompensas, PREMIOS, Recompensas } from "../utils/recompensas";

const AZUL = "#4C6EF5";

/** Quadro do smartwatch: convida a conectar ou, conectado, mostra passos, gasto e treino do dia. */
export function CardSmartwatch({ pesoKg, onAbrir }: { pesoKg: number; onAbrir: () => void }) {
  const c = useCores();
  const st = useMemo(() => estilos(c), [c]);
  const [s, setS] = useState<SaudeDoDia | null>(null);
  useFocusEffect(useCallback(() => { lerSaudeDoDia(pesoKg).then(setS).catch(() => {}); }, [pesoKg]));

  const treinoMin = s?.treinos.reduce((t, x) => t + x.minutos, 0) ?? 0;
  return (
    <Toque style={st.card} escala={0.98} onPress={onAbrir} accessibilityRole="button" accessibilityLabel={s?.conectado ? "Smartwatch conectado" : "Conectar smartwatch"}>
      <View style={st.topo}>
        <View style={[st.bolha, { backgroundColor: `${AZUL}22` }]}><Feather name="watch" size={20} color={AZUL} /></View>
        <View style={{ flex: 1 }}>
          <Text style={st.titulo}>{s?.conectado ? "Smartwatch conectado" : "Conectar smartwatch"}</Text>
          <Text style={st.sub}>{s?.conectado ? "Atividade de hoje" : "Traga passos e treinos para o seu dia"}</Text>
        </View>
        <Feather name="chevron-right" size={18} color={c.textSecondary} />
      </View>
      {s?.conectado && (
        <View style={st.metricas}>
          <Metrica st={st} valor={(s.passos ?? 0).toLocaleString("pt-BR")} rotulo="passos" />
          <Metrica st={st} valor={`${Math.round(s.caloriasGastas)}`} rotulo="kcal gastas" />
          <Metrica st={st} valor={treinoMin ? formatarDuracao(treinoMin) : "—"} rotulo="treino" />
        </View>
      )}
    </Toque>
  );
}

function Metrica({ st, valor, rotulo }: { st: ReturnType<typeof estilos>; valor: string; rotulo: string }) {
  return (
    <View style={st.metrica}>
      <Text style={st.metricaValor}>{valor}</Text>
      <Text style={st.metricaRotulo}>{rotulo}</Text>
    </View>
  );
}

/** Quadro da sequência de dias registrando, com o próximo marco. */
export function CardSequencia({ onAbrir }: { onAbrir: () => void }) {
  const c = useCores();
  const st = useMemo(() => estilos(c), [c]);
  const [r, setR] = useState<Recompensas | null>(null);
  useFocusEffect(useCallback(() => { carregarRecompensas().then(setR).catch(() => {}); }, []));

  const dias = r?.sequenciaAtual ?? 0;
  const proximo = PREMIOS.find((p) => p.dias > dias);
  const frac = proximo ? Math.min(dias / proximo.dias, 1) : 1;
  return (
    <Toque style={st.card} escala={0.98} onPress={onAbrir} accessibilityRole="button" accessibilityLabel="Ver recompensas">
      <View style={st.topo}>
        <View style={[st.bolha, { backgroundColor: "#FF8A2A22" }]}><Feather name="zap" size={20} color="#FF8A2A" /></View>
        <View style={{ flex: 1 }}>
          <Text style={st.titulo}>{dias} {dias === 1 ? "dia" : "dias"} seguidos</Text>
          <Text style={st.sub}>{proximo ? `Faltam ${proximo.dias - dias} para "${proximo.titulo}"` : "Todos os marcos conquistados!"}</Text>
        </View>
        <Feather name="chevron-right" size={18} color={c.textSecondary} />
      </View>
      <View style={st.trilha}><View style={[st.preench, { width: `${frac * 100}%` }]} /></View>
    </Toque>
  );
}

const estilos = (c: Cores) => StyleSheet.create({
  card: { ...vidro(c), borderRadius: 24, padding: 16, gap: 14 },
  topo: { flexDirection: "row", alignItems: "center", gap: 12 },
  bolha: { width: 42, height: 42, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  titulo: { fontSize: 15, fontWeight: "800", color: c.textPrimary },
  sub: { fontSize: 12, color: c.textSecondary, marginTop: 2 },
  metricas: { flexDirection: "row", gap: 8 },
  metrica: { flex: 1, alignItems: "center", paddingVertical: 8, borderRadius: 14, backgroundColor: c.fundoSuave },
  metricaValor: { fontSize: 16, fontWeight: "800", color: c.textPrimary },
  metricaRotulo: { fontSize: 10.5, color: c.textSecondary, marginTop: 1 },
  trilha: { height: 8, borderRadius: 4, backgroundColor: c.trilha, overflow: "hidden" },
  preench: { height: "100%", borderRadius: 4, backgroundColor: "#FF8A2A" },
});
