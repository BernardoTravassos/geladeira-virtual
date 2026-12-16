import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, FlatList, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useCores } from "../theme/tema";
import type { Cores } from "../theme/colors";
import { enviarMensagem, listarMensagens, novoId, useRepetir, type Mensagem } from "../services/mensagens";

type Envio = { id: string; texto: string; falhou: boolean };
type Linha = Mensagem & { envio?: "enviando" | "falhou" };

/** O que ainda não chegou ao servidor sobrevive a fechar e abrir a conversa (até fechar o app). */
const naFila = new Map<string, Envio[]>();

function quando(iso: string) {
  const d = new Date(iso.replace(/(\.\d{3})\d+/, "$1"));
  const hora = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  return d.toDateString() === new Date().toDateString() ? hora : `${d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })} ${hora}`;
}

/** Lista de mensagens e campo de envio de um vínculo. Usada no balão do paciente e na tela de conversa. */
export default function Conversa({ vinculoId, ativa = true, dica, aoDigitar }: { vinculoId: string; ativa?: boolean; dica: string; aoDigitar?: (digitando: boolean) => void }) {
  const colors = useCores();
  const styles = useMemo(() => criarStyles(colors), [colors]);
  const [mensagens, setMensagens] = useState<Mensagem[] | null>(null);
  const [envios, setEnvios] = useState<Envio[]>(() => naFila.get(vinculoId) ?? []);
  const [falhouCarregar, setFalhouCarregar] = useState(false);
  const [texto, setTexto] = useState("");
  const lista = useRef<FlatList<Linha>>(null);
  const vivo = useRef(true);
  useEffect(() => {
    vivo.current = true;
    return () => { vivo.current = false; };
  }, []);

  const atualizarFila = useCallback((mudar: (f: Envio[]) => Envio[]) => {
    const nova = mudar(naFila.get(vinculoId) ?? []);
    naFila.set(vinculoId, nova);
    if (vivo.current) setEnvios(nova);
  }, [vinculoId]);

  const buscar = useCallback(async () => {
    try {
      const novas = await listarMensagens(vinculoId);
      if (!vivo.current) return;
      setMensagens(novas);
      setFalhouCarregar(false);
      atualizarFila((f) => f.filter((e) => !novas.some((m) => m.id === e.id)));
    } catch {
      if (vivo.current) setFalhouCarregar(true);
    }
  }, [vinculoId, atualizarFila]);
  useRepetir(buscar, 5000, ativa);

  async function mandar(id: string, t: string) {
    atualizarFila((f) => [...f.filter((e) => e.id !== id), { id, texto: t, falhou: false }]);
    try {
      const salva = await enviarMensagem(vinculoId, id, t);
      if (vivo.current) setMensagens((m) => [...(m ?? []).filter((x) => x.id !== salva.id), salva]);
      atualizarFila((f) => f.filter((e) => e.id !== id));
    } catch {
      atualizarFila((f) => f.map((e) => (e.id === id ? { ...e, falhou: true } : e)));
    }
  }

  function enviar() {
    const t = texto.trim();
    if (!t) return;
    setTexto("");
    mandar(novoId(), t);
  }

  const linhas: Linha[] = [
    ...(mensagens ?? []),
    ...envios.map((e) => ({ id: e.id, texto: e.texto, minha: true, criadoEm: "", lida: false, envio: e.falhou ? ("falhou" as const) : ("enviando" as const) })),
  ];

  return (
    <View style={styles.raiz}>
      {falhouCarregar && <Text style={styles.aviso}>Sem conexão com o servidor. Tentando de novo…</Text>}
      {mensagens === null && !falhouCarregar && <ActivityIndicator color={colors.primary} style={{ marginTop: 16 }} />}
      <FlatList
        ref={lista}
        data={linhas}
        keyExtractor={(m) => m.id}
        style={styles.lista}
        contentContainerStyle={{ padding: 14, gap: 8 }}
        onContentSizeChange={() => lista.current?.scrollToEnd({ animated: false })}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={mensagens ? <Text style={styles.vazio}>{dica}</Text> : undefined}
        renderItem={({ item }) => (
          <TouchableOpacity
            disabled={item.envio !== "falhou"}
            onPress={() => mandar(item.id, item.texto)}
            activeOpacity={0.7}
            style={[styles.balao, item.minha ? styles.meu : styles.dela, item.envio === "falhou" && styles.falhou]}
          >
            <Text selectable={!item.envio} style={[styles.texto, item.minha && { color: "#fff" }]}>{item.texto}</Text>
            <Text style={[styles.quando, item.minha && { color: "rgba(255,255,255,0.8)" }]}>
              {item.envio === "enviando" ? "enviando…" : item.envio === "falhou" ? "não enviada · toque para tentar de novo" : `${quando(item.criadoEm)}${item.minha && item.lida ? " · lida" : ""}`}
            </Text>
          </TouchableOpacity>
        )}
      />
      <View style={styles.entrada}>
        <TextInput
          value={texto}
          onChangeText={setTexto}
          placeholder="Escreva sua mensagem..."
          placeholderTextColor={colors.textSecondary}
          style={styles.campo}
          multiline
          maxLength={1000}
          onFocus={() => { aoDigitar?.(true); setTimeout(() => lista.current?.scrollToEnd({ animated: true }), 80); }}
          onBlur={() => aoDigitar?.(false)}
        />
        <TouchableOpacity onPress={enviar} disabled={!texto.trim()} style={[styles.enviar, !texto.trim() && { opacity: 0.4 }]} accessibilityRole="button" accessibilityLabel="Enviar">
          <Feather name="send" size={18} color="#fff" />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const criarStyles = (colors: Cores) =>
  StyleSheet.create({
    raiz: { flexGrow: 1, flexShrink: 1 },
    lista: { flexGrow: 1, flexShrink: 1 },
    aviso: { fontSize: 12, color: "#D6455D", textAlign: "center", paddingTop: 10 },
    vazio: { fontSize: 13, color: colors.textSecondary, textAlign: "center", lineHeight: 19, padding: 20 },
    balao: { maxWidth: "82%", borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8, gap: 3 },
    meu: { alignSelf: "flex-end", backgroundColor: colors.primary, borderBottomRightRadius: 4 },
    dela: { alignSelf: "flex-start", backgroundColor: colors.verdeSuave, borderBottomLeftRadius: 4 },
    falhou: { backgroundColor: "#B3394F" },
    texto: { fontSize: 14, lineHeight: 19, color: colors.textPrimary },
    quando: { fontSize: 10, color: colors.textSecondary, alignSelf: "flex-end" },
    entrada: { flexDirection: "row", alignItems: "flex-end", gap: 8, padding: 10, borderTopWidth: 1, borderTopColor: colors.border },
    campo: { flex: 1, maxHeight: 100, minHeight: 40, borderRadius: 20, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14, paddingTop: 10, paddingBottom: 10, fontSize: 14, color: colors.textPrimary },
    enviar: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  });
