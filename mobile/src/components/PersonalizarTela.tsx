import React, { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Modal, PanResponder, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useCores } from "../theme/tema";
import type { Cores } from "../theme/colors";
import { IdSecao, ORDEM_PADRAO, SECOES, TODAS } from "../utils/telaInicial";

const ALTURA = 64; // altura fixa da linha: o arrastar calcula a posição por ela

const porId = Object.fromEntries(SECOES.map((s) => [s.id, s])) as Record<IdSecao, (typeof SECOES)[number]>;

type Props = { visivel: boolean; ativos: IdSecao[]; onSalvar: (ids: IdSecao[]) => void; onFechar: () => void };

/** Folha para escolher quais blocos aparecem na tela principal e em que ordem. */
export default function PersonalizarTela({ visivel, ativos, onSalvar, onFechar }: Props) {
  const c = useCores();
  const styles = useMemo(() => criarStyles(c), [c]);
  const insets = useSafeAreaInsets();
  const [r, setR] = useState<IdSecao[]>(ativos);
  useEffect(() => { if (visivel) setR(ativos); }, [visivel]); // eslint-disable-line react-hooks/exhaustive-deps

  const [arrastando, setArrastando] = useState<number | null>(null);
  const [alvo, setAlvo] = useState<number | null>(null);
  const soltar = (de: number, para: number) => setR((x) => {
    const n = [...x]; const [m] = n.splice(de, 1); n.splice(para, 0, m); return n;
  });
  /** Para onde a linha `i` escorrega enquanto a linha `arrastando` está sobre a posição `alvo`. */
  const deslocDe = (i: number): -1 | 0 | 1 => {
    if (arrastando === null || alvo === null || i === arrastando) return 0;
    if (arrastando < alvo && i > arrastando && i <= alvo) return -1;
    if (arrastando > alvo && i < arrastando && i >= alvo) return 1;
    return 0;
  };
  const alternar = (id: IdSecao) => setR((x) => (x.includes(id) ? x.filter((y) => y !== id) : [...x, id]));
  const mover = (id: IdSecao, d: -1 | 1) => setR((x) => {
    const i = x.indexOf(id), j = i + d;
    if (i < 0 || j < 0 || j >= x.length) return x;
    const n = [...x]; [n[i], n[j]] = [n[j], n[i]]; return n;
  });

  const lista = [...r, ...TODAS.filter((id) => !r.includes(id))];

  return (
    <Modal visible={visivel} transparent animationType="slide" onRequestClose={onFechar} statusBarTranslucent>
      <Pressable style={styles.fundo} onPress={onFechar} />
      <View style={[styles.folha, { paddingBottom: 16 + insets.bottom }]}>
        <View style={styles.puxador} />
        <Text style={styles.titulo}>Personalizar tela inicial</Text>
        <Text style={styles.sub}>Ligue os quadrantes que você quer ver. Segure e arraste a alça para mudar de posição (ou use as setas).</Text>
        <ScrollView style={{ maxHeight: 460 }} showsVerticalScrollIndicator={false} scrollEnabled={arrastando === null}>
          {r.map((id, i) => (
            <LinhaArrastavel
              key={id}
              id={id}
              indice={i}
              total={r.length}
              styles={styles}
              cores={c}
              alvo={false}
              erguida={arrastando === i}
              emArraste={arrastando !== null}
              desloc={deslocDe(i)}
              onAlternar={alternar}
              onMover={mover}
              onInicio={(ix) => { setArrastando(ix); setAlvo(ix); }}
              onAlvo={setAlvo}
              onFim={(de, para) => { setArrastando(null); setAlvo(null); if (de !== para) soltar(de, para); }}
            />
          ))}
          {lista.slice(r.length).map((id) => {
            const sec = porId[id];
            return (
              <View key={id} style={[styles.linha, { height: ALTURA }]}>
                <TouchableOpacity style={styles.principal} onPress={() => alternar(id)} accessibilityRole="switch" accessibilityState={{ checked: false }} accessibilityLabel={sec.rotulo}>
                  <View style={[styles.bolha, { opacity: 0.5 }]}><Feather name={sec.icone as any} size={18} color={c.primary} /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.nome, { color: c.textSecondary }]}>{sec.rotulo}</Text>
                    <Text style={styles.desc} numberOfLines={1}>{sec.descricao}</Text>
                  </View>
                  <View style={styles.caixa} />
                </TouchableOpacity>
              </View>
            );
          })}
        </ScrollView>
        <View style={styles.acoes}>
          <TouchableOpacity style={styles.sec} onPress={() => setR(ORDEM_PADRAO)} accessibilityRole="button"><Text style={styles.secTxt}>Restaurar padrão</Text></TouchableOpacity>
          <TouchableOpacity style={styles.btn} onPress={() => onSalvar(r)} accessibilityRole="button"><Text style={styles.btnTxt}>Salvar</Text></TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

type LinhaProps = {
  id: IdSecao; indice: number; total: number; styles: ReturnType<typeof criarStyles>; cores: Cores; alvo: boolean; erguida: boolean; desloc: -1 | 0 | 1; emArraste: boolean;
  onAlternar: (id: IdSecao) => void; onMover: (id: IdSecao, d: -1 | 1) => void;
  onInicio: (i: number) => void; onAlvo: (i: number) => void; onFim: (de: number, para: number) => void;
};

/** Linha de um bloco ligado: a alça à esquerda arrasta para cima ou para baixo. */
function LinhaArrastavel({ id, indice, total, styles, cores: c, alvo, erguida, desloc, emArraste, onAlternar, onMover, onInicio, onAlvo, onFim }: LinhaProps) {
  const sec = porId[id];
  const y = useRef(new Animated.Value(0)).current;
  // Abre espaço: as outras linhas deslizam uma posição enquanto a arrastada passa por elas.
  const abre = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!emArraste) { abre.setValue(0); return; } // ao soltar, a ordem já mudou: volta sem animar
    Animated.spring(abre, { toValue: desloc * ALTURA, friction: 8, tension: 140, useNativeDriver: true }).start();
  }, [desloc, emArraste, abre]);
  // O PanResponder é criado uma vez; estes refs mantêm o índice e o total atuais.
  const ref = useRef({ indice, total, onInicio, onAlvo, onFim });
  ref.current = { indice, total, onInicio, onAlvo, onFim };

  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => ref.current.onInicio(ref.current.indice),
    onPanResponderMove: (_, g) => {
      y.setValue(g.dy);
      const { indice: i, total: t } = ref.current;
      ref.current.onAlvo(Math.max(0, Math.min(t - 1, i + Math.round(g.dy / ALTURA))));
    },
    onPanResponderRelease: (_, g) => {
      const { indice: i, total: t } = ref.current;
      const para = Math.max(0, Math.min(t - 1, i + Math.round(g.dy / ALTURA)));
      y.setValue(0);
      ref.current.onFim(i, para);
    },
    onPanResponderTerminate: () => { y.setValue(0); ref.current.onFim(ref.current.indice, ref.current.indice); },
  })).current;

  return (
    <Animated.View style={[styles.linha, { height: ALTURA, transform: [{ translateY: Animated.add(y, abre) }] }, erguida && { zIndex: 20, elevation: 6, backgroundColor: c.surface }, alvo && { backgroundColor: c.verdeSuave, borderRadius: 14 }]}>
      <View {...pan.panHandlers} style={styles.alca} accessibilityLabel={`Arrastar ${sec.rotulo}`}>
        <Feather name="menu" size={20} color={c.textSecondary} />
      </View>
      <TouchableOpacity style={styles.principal} onPress={() => onAlternar(id)} accessibilityRole="switch" accessibilityState={{ checked: true }} accessibilityLabel={sec.rotulo}>
        <View style={styles.bolha}><Feather name={sec.icone as any} size={18} color={c.primary} /></View>
        <View style={{ flex: 1 }}>
          <Text style={styles.nome}>{sec.rotulo}</Text>
          <Text style={styles.desc} numberOfLines={1}>{sec.descricao}</Text>
        </View>
        <View style={[styles.caixa, styles.caixaLigada]}><Feather name="check" size={14} color={c.textoSobreMarca} /></View>
      </TouchableOpacity>
      <View style={{ gap: 2 }}>
        <TouchableOpacity disabled={indice === 0} onPress={() => onMover(id, -1)} hitSlop={6} accessibilityLabel={`Subir ${sec.rotulo}`}>
          <Feather name="chevron-up" size={20} color={indice === 0 ? c.border : c.textSecondary} />
        </TouchableOpacity>
        <TouchableOpacity disabled={indice === total - 1} onPress={() => onMover(id, 1)} hitSlop={6} accessibilityLabel={`Descer ${sec.rotulo}`}>
          <Feather name="chevron-down" size={20} color={indice === total - 1 ? c.border : c.textSecondary} />
        </TouchableOpacity>
      </View>
    </Animated.View>
  );
}

const criarStyles = (c: Cores) => StyleSheet.create({
  fundo: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)" },
  folha: { backgroundColor: c.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 10 },
  puxador: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: c.border, marginBottom: 14 },
  titulo: { fontSize: 18, fontWeight: "800", color: c.textPrimary },
  sub: { fontSize: 12, color: c.textSecondary, marginTop: 2, marginBottom: 8 },
  linha: { flexDirection: "row", alignItems: "center", gap: 8, borderBottomWidth: 1, borderBottomColor: c.border },
  principal: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10 },
  bolha: { width: 38, height: 38, borderRadius: 13, backgroundColor: c.verdeSuave, alignItems: "center", justifyContent: "center" },
  nome: { fontSize: 14, fontWeight: "700", color: c.textPrimary },
  desc: { fontSize: 11.5, color: c.textSecondary, marginTop: 1 },
  alca: { width: 30, height: 44, alignItems: "center", justifyContent: "center" },
  caixa: { width: 22, height: 22, borderRadius: 7, borderWidth: 1.5, borderColor: c.eixo, alignItems: "center", justifyContent: "center" },
  caixaLigada: { backgroundColor: c.botao, borderColor: c.botao },
  acoes: { flexDirection: "row", gap: 10, marginTop: 14 },
  sec: { flex: 1, height: 46, borderRadius: 16, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: c.border },
  secTxt: { fontSize: 14, fontWeight: "700", color: c.textSecondary },
  btn: { flex: 1, height: 46, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: c.botao },
  btnTxt: { fontSize: 14, fontWeight: "800", color: c.textoSobreMarca },
});
