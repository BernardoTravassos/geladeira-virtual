import React, { useEffect, useMemo, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useCores, useTema } from "../theme/tema";
import { vidro, type Cores } from "../theme/colors";
import Toque from "./Toque";
import { CATALOGO, DefAtalho, IdAtalho, MAXIMO_ATALHOS, PADRAO, carregarAtalhos, salvarAtalhos } from "../utils/atalhos";

const porId = Object.fromEntries(CATALOGO.map((a) => [a.id, a])) as Record<IdAtalho, DefAtalho>;

function Icone({ def, tamanho, cor }: { def: DefAtalho; tamanho: number; cor: string }) {
  return def.familia === "mc"
    ? <MaterialCommunityIcons name={def.icone as any} size={tamanho} color={cor} />
    : <Feather name={def.icone as any} size={tamanho} color={cor} />;
}

type Props = {
  /** Executa o atalho tocado (a Home sabe navegar, registrar água etc.). */
  onAbrir: (id: IdAtalho) => void;
  /** Atalhos que não fazem sentido agora (ex.: "Nutri" sem nutricionista vinculado). */
  indisponiveis?: IdAtalho[];
};

/** Quadro de atalhos da tela inicial, com edição: escolher, ordenar e remover. */
export default function AtalhosRapidos({ onAbrir, indisponiveis = [] }: Props) {
  const colors = useCores();
  const { escuro } = useTema();
  const styles = useMemo(() => criarStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  const [ids, setIds] = useState<IdAtalho[]>(PADRAO);
  const [editando, setEditando] = useState(false);
  const [rascunho, setRascunho] = useState<IdAtalho[]>(PADRAO);

  useEffect(() => { carregarAtalhos().then(setIds); }, []);

  function abrirEdicao() { setRascunho(ids); setEditando(true); }
  function alternar(id: IdAtalho) {
    setRascunho((r) => (r.includes(id) ? r.filter((x) => x !== id) : r.length < MAXIMO_ATALHOS ? [...r, id] : r));
  }
  function mover(id: IdAtalho, d: -1 | 1) {
    setRascunho((r) => {
      const i = r.indexOf(id), j = i + d;
      if (i < 0 || j < 0 || j >= r.length) return r;
      const n = [...r];
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });
  }
  async function salvar() {
    setIds(rascunho);
    setEditando(false);
    await salvarAtalhos(rascunho).catch(() => {});
  }

  const visiveis = ids.filter((id) => !indisponiveis.includes(id));
  const fundoIcone = (cor: string) => (escuro ? `${cor}26` : `${cor}1F`);

  return (
    <View>
      <View style={styles.cabecalho}>
        <Text style={styles.titulo}>Atalhos</Text>
        <TouchableOpacity onPress={abrirEdicao} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }} accessibilityRole="button" accessibilityLabel="Personalizar atalhos">
          <Text style={styles.link}>Personalizar</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.grade}>
        {visiveis.map((id) => {
          const def = porId[id];
          return (
            <View key={id} style={styles.celula}>
            <Toque style={styles.item} escala={0.93} onPress={() => onAbrir(id)} accessibilityRole="button" accessibilityLabel={def.descricao}>
              <View style={[styles.bolha, { backgroundColor: fundoIcone(def.cor), borderColor: `${def.cor}${escuro ? "66" : "33"}` }]}>
                <Icone def={def} tamanho={22} cor={def.cor} />
              </View>
              <Text style={styles.rotulo} numberOfLines={1}>{def.rotulo}</Text>
            </Toque>
            </View>
          );
        })}
        {visiveis.length < MAXIMO_ATALHOS && (
          <View style={styles.celula}>
          <Toque style={styles.item} escala={0.93} onPress={abrirEdicao} accessibilityRole="button" accessibilityLabel="Adicionar atalho">
            <View style={[styles.bolha, styles.bolhaAdd]}>
              <Feather name="plus" size={22} color={colors.textSecondary} />
            </View>
            <Text style={styles.rotulo}>Adicionar</Text>
          </Toque>
          </View>
        )}
      </View>

      <Modal visible={editando} transparent animationType="slide" onRequestClose={() => setEditando(false)} statusBarTranslucent>
        <Pressable style={styles.fundoModal} onPress={() => setEditando(false)} />
        <View style={[styles.folha, { paddingBottom: 16 + insets.bottom }]}>
          <View style={styles.puxador} />
          <Text style={styles.folhaTitulo}>Personalizar atalhos</Text>
          <Text style={styles.folhaSub}>Escolha até {MAXIMO_ATALHOS} e use as setas para ordenar. {rascunho.length}/{MAXIMO_ATALHOS}</Text>
          <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false}>
            {[...rascunho, ...CATALOGO.map((a) => a.id).filter((id) => !rascunho.includes(id))].map((id) => {
              const def = porId[id];
              const ligado = rascunho.includes(id);
              const pos = rascunho.indexOf(id);
              const cheio = !ligado && rascunho.length >= MAXIMO_ATALHOS;
              return (
                <View key={id} style={[styles.linha, cheio && { opacity: 0.45 }]}>
                  <TouchableOpacity style={styles.linhaPrincipal} disabled={cheio} onPress={() => alternar(id)} accessibilityRole="checkbox" accessibilityState={{ checked: ligado }} accessibilityLabel={def.rotulo}>
                    <View style={[styles.bolhaPeq, { backgroundColor: fundoIcone(def.cor) }]}>
                      <Icone def={def} tamanho={18} cor={def.cor} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.linhaNome}>{def.rotulo}</Text>
                      <Text style={styles.linhaDesc} numberOfLines={1}>{def.descricao}</Text>
                    </View>
                    <View style={[styles.caixa, ligado && styles.caixaLigada]}>
                      {ligado && <Feather name="check" size={14} color={colors.textoSobreMarca} />}
                    </View>
                  </TouchableOpacity>
                  {ligado && (
                    <View style={styles.setas}>
                      <TouchableOpacity disabled={pos === 0} onPress={() => mover(id, -1)} hitSlop={6} accessibilityLabel={`Mover ${def.rotulo} para antes`}>
                        <Feather name="chevron-up" size={20} color={pos === 0 ? colors.border : colors.textSecondary} />
                      </TouchableOpacity>
                      <TouchableOpacity disabled={pos === rascunho.length - 1} onPress={() => mover(id, 1)} hitSlop={6} accessibilityLabel={`Mover ${def.rotulo} para depois`}>
                        <Feather name="chevron-down" size={20} color={pos === rascunho.length - 1 ? colors.border : colors.textSecondary} />
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              );
            })}
          </ScrollView>
          <View style={styles.acoes}>
            <TouchableOpacity style={styles.botaoSec} onPress={() => setRascunho(PADRAO)} accessibilityRole="button">
              <Text style={styles.botaoSecTxt}>Restaurar padrão</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.botao} onPress={salvar} accessibilityRole="button">
              <Text style={styles.botaoTxt}>Salvar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const criarStyles = (c: Cores) => StyleSheet.create({
  cabecalho: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
  titulo: { fontSize: 20, fontWeight: "800", letterSpacing: -0.3, color: c.textPrimary },
  link: { fontSize: 11, color: c.primary, fontWeight: "600" },
  grade: { flexDirection: "row", flexWrap: "wrap", rowGap: 14, ...vidro(c), borderRadius: 24, paddingVertical: 16, paddingHorizontal: 8 },
  celula: { width: "25%" },
  item: { width: "100%", alignItems: "center", gap: 6 },
  bolha: { width: 52, height: 52, borderRadius: 18, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  bolhaAdd: { borderStyle: "dashed", borderColor: c.border, backgroundColor: "transparent" },
  rotulo: { fontSize: 11, fontWeight: "600", color: c.textPrimary, maxWidth: "92%" },
  fundoModal: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)" },
  folha: { backgroundColor: c.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 10 },
  puxador: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: c.border, marginBottom: 14 },
  folhaTitulo: { fontSize: 18, fontWeight: "800", color: c.textPrimary },
  folhaSub: { fontSize: 12, color: c.textSecondary, marginTop: 2, marginBottom: 8 },
  linha: { flexDirection: "row", alignItems: "center", gap: 8, borderBottomWidth: 1, borderBottomColor: c.border },
  linhaPrincipal: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10 },
  bolhaPeq: { width: 38, height: 38, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  linhaNome: { fontSize: 14, fontWeight: "700", color: c.textPrimary },
  linhaDesc: { fontSize: 11.5, color: c.textSecondary, marginTop: 1 },
  caixa: { width: 22, height: 22, borderRadius: 7, borderWidth: 1.5, borderColor: c.eixo, alignItems: "center", justifyContent: "center" },
  caixaLigada: { backgroundColor: c.botao, borderColor: c.botao },
  setas: { gap: 2 },
  acoes: { flexDirection: "row", gap: 10, marginTop: 14 },
  botaoSec: { flex: 1, height: 46, borderRadius: 16, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: c.border },
  botaoSecTxt: { fontSize: 14, fontWeight: "700", color: c.textSecondary },
  botao: { flex: 1, height: 46, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: c.botao },
  botaoTxt: { fontSize: 14, fontWeight: "800", color: c.textoSobreMarca },
});
