import React, { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, Alert, Modal, RefreshControl, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import FundoVivo from "../components/FundoVivo";
import Toque from "../components/Toque";
import Aparecer from "../components/Aparecer";
import AvatarNutri from "../components/AvatarNutri";
import { useCores } from "../theme/tema";
import { vidro, type Cores } from "../theme/colors";
import { useFeedback } from "../components/Feedback";
import { cancelarReuniao, erroDaApi, listarReunioes, marcarReuniao, remarcarReuniao, type ReuniaoMarcada } from "../services/agenda";
import { listarPacientes, papelAtual, type PacienteDoNutri } from "../services/nutri";
import { agendarLembretesReuniao } from "../utils/avisosReuniao";

const DURACOES = [20, 30, 45, 60];
const DIAS_SEMANA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

const hora = (d: Date) => d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
const mesmoDia = (a: Date, b: Date) => a.toDateString() === b.toDateString();
function rotuloDia(d: Date) {
  const hoje = new Date();
  const amanha = new Date(hoje.getTime() + 86400000);
  if (mesmoDia(d, hoje)) return "Hoje";
  if (mesmoDia(d, amanha)) return "Amanhã";
  return `${DIAS_SEMANA[d.getDay()]}, ${d.getDate()}/${String(d.getMonth() + 1).padStart(2, "0")}`;
}
/** "em 2 h", "em 12 min", "agora". */
function faltam(d: Date) {
  const min = Math.round((d.getTime() - Date.now()) / 60000);
  if (min <= 0) return "agora";
  if (min < 60) return `em ${min} min`;
  if (min < 24 * 60) return `em ${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ""}`;
  return `em ${Math.round(min / 1440)} dia(s)`;
}
const duracaoTxt = (seg: number) => (seg < 60 ? `${seg} s` : `${Math.round(seg / 60)} min`);
const ROTULO_STATUS: Record<string, string> = { concluida: "Concluída", cancelada: "Cancelada", nao_realizada: "Não aconteceu", em_andamento: "Em andamento", agendada: "Marcada" };

/** Agenda de reuniões: próximas (com horário e entrada direta) e histórico. O nutricionista marca, remarca e cancela. */
export default function AgendaReunioesScreen({ navigation, route }: any) {
  const colors = useCores();
  const styles = useMemo(() => criarStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  const feedback = useFeedback();
  const [ehNutri, setEhNutri] = useState(false);
  const [proximas, setProximas] = useState<ReuniaoMarcada[]>([]);
  const [historico, setHistorico] = useState<ReuniaoMarcada[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [atualizando, setAtualizando] = useState(false);
  const [erro, setErro] = useState("");
  const [editor, setEditor] = useState<{ remarcar?: ReuniaoMarcada; vinculoId?: string } | null>(null);
  const [aberta, setAberta] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    try {
      const [papel, l] = await Promise.all([papelAtual(), listarReunioes()]);
      setEhNutri(papel === "nutricionista");
      setProximas(l.proximas);
      setHistorico(l.historico);
      setErro("");
      agendarLembretesReuniao(l.proximas);
    } catch {
      setErro("Não foi possível carregar a agenda. Puxe para tentar de novo.");
    } finally {
      setCarregando(false);
      setAtualizando(false);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    carregar();
    // vindo da ficha do paciente: já abre o agendamento dele
    const v = route?.params?.agendarVinculo;
    if (v) { setEditor({ vinculoId: v }); navigation.setParams({ agendarVinculo: undefined }); }
  }, [carregar])); // eslint-disable-line react-hooks/exhaustive-deps

  function cancelar(r: ReuniaoMarcada) {
    Alert.alert("Cancelar reunião", `Cancelar a reunião de ${rotuloDia(new Date(r.quando)).toLowerCase()} às ${hora(new Date(r.quando))}? ${r.papel === "nutricionista" ? "O paciente" : "Sua nutricionista"} será avisado.`, [
      { text: "Manter", style: "cancel" },
      { text: "Cancelar reunião", style: "destructive", onPress: async () => {
        try { await cancelarReuniao(r.id); feedback.sucesso("Reunião cancelada"); carregar(); }
        catch (e) { Alert.alert("Não foi possível cancelar", erroDaApi(e, "Tente de novo.")); }
      } },
    ]);
  }

  const entrar = (r: ReuniaoMarcada) => navigation.navigate("Reuniao", { vinculoId: r.vinculoId, nome: r.outro.nome });
  /** A sala abre 15 min antes do horário (o servidor também aceita nesse prazo). */
  const podeEntrar = (r: ReuniaoMarcada) => r.status === "em_andamento" || new Date(r.quando).getTime() - Date.now() <= 15 * 60000;

  return (
    <View style={styles.tela}>
      <FundoVivo />
      <View style={styles.topo}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.voltar} accessibilityLabel="Voltar"><Feather name="arrow-left" size={20} color={colors.primary} /></TouchableOpacity>
        <Text style={styles.titulo}>Reuniões</Text>
        {ehNutri && (
          <Toque style={styles.novo} onPress={() => setEditor({})} accessibilityRole="button" accessibilityLabel="Marcar reunião">
            <Feather name="plus" size={16} color={colors.textoSobreMarca} /><Text style={styles.novoTxt}>Marcar</Text>
          </Toque>
        )}
      </View>

      {carregando ? <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} /> : (
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 + insets.bottom, gap: 12 }} showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={atualizando} onRefresh={() => { setAtualizando(true); carregar(); }} tintColor={colors.primary} />}>
          {!!erro && <Text style={styles.erro}>{erro}</Text>}

          <Text style={styles.secao}>Próximas</Text>
          {proximas.length === 0 && !erro && (
            <View style={[styles.card, { alignItems: "center", gap: 6 }]}>
              <Feather name="calendar" size={26} color={colors.textSecondary} />
              <Text style={styles.nome}>Nenhuma reunião marcada</Text>
              <Text style={styles.sub}>{ehNutri ? "Toque em Marcar para combinar um horário com um paciente." : "Quando sua nutricionista marcar, o horário aparece aqui e você recebe um aviso."}</Text>
            </View>
          )}
          {proximas.map((r, i) => {
            const d = new Date(r.quando);
            const agora = podeEntrar(r);
            return (
              <Aparecer key={r.id} ordem={i} base={0}>
                <View style={[styles.card, agora && { borderColor: colors.primary, borderWidth: 1.5 }]}>
                  <View style={styles.linha}>
                    <View style={styles.data}><Text style={styles.dataDia}>{d.getDate()}</Text><Text style={styles.dataMes}>{DIAS_SEMANA[d.getDay()]}</Text></View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.nome} numberOfLines={1}>{r.outro.nome}</Text>
                      <Text style={styles.sub}>{rotuloDia(d)} · {hora(d)} · {r.duracaoMin} min</Text>
                      <Text style={[styles.sub, { color: colors.primary, fontWeight: "800" }]}>{r.status === "em_andamento" ? "Em andamento agora" : faltam(d)}</Text>
                    </View>
                    <AvatarNutri nome={r.outro.nome} url={r.outro.fotoUrl} tamanho={44} />
                  </View>
                  {!!r.observacao && <Text style={styles.obs}>“{r.observacao}”</Text>}
                  <View style={styles.acoes}>
                    {agora ? (
                      <Toque style={[styles.btn, styles.btnPrimario]} onPress={() => entrar(r)} accessibilityRole="button">
                        <Feather name="video" size={15} color={colors.textoSobreMarca} /><Text style={[styles.btnTxt, { color: colors.textoSobreMarca }]}>{r.status === "em_andamento" ? "Entrar" : "Entrar na sala"}</Text>
                      </Toque>
                    ) : <Text style={[styles.sub, { flex: 1 }]}>A sala abre 15 min antes.</Text>}
                    {r.status === "agendada" && ehNutri && (
                      <TouchableOpacity style={styles.btn} onPress={() => setEditor({ remarcar: r })} accessibilityRole="button"><Feather name="edit-2" size={14} color={colors.textPrimary} /><Text style={styles.btnTxt}>Remarcar</Text></TouchableOpacity>
                    )}
                    {r.status === "agendada" && (
                      <TouchableOpacity style={styles.btn} onPress={() => cancelar(r)} accessibilityRole="button"><Feather name="x" size={14} color={colors.erroTexto} /><Text style={[styles.btnTxt, { color: colors.erroTexto }]}>Cancelar</Text></TouchableOpacity>
                    )}
                  </View>
                </View>
              </Aparecer>
            );
          })}

          {historico.length > 0 && <Text style={[styles.secao, { marginTop: 8 }]}>Histórico</Text>}
          {historico.map((r) => {
            const d = new Date(r.quando);
            const resumo = parseResumo(r.resumo);
            const exp = aberta === r.id;
            return (
              <TouchableOpacity key={r.id} activeOpacity={0.85} disabled={!resumo} onPress={() => setAberta(exp ? null : r.id)} style={styles.card}>
                <View style={styles.linha}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.nome} numberOfLines={1}>{r.outro.nome}</Text>
                    <Text style={styles.sub}>{rotuloDia(d)} · {hora(d)}{r.avulsa ? " · sem marcação" : ""}</Text>
                  </View>
                  <View style={{ alignItems: "flex-end", gap: 2 }}>
                    <Text style={[styles.selo, r.status === "concluida" && { color: colors.primary }, r.status === "cancelada" && { color: colors.erroTexto }]}>{ROTULO_STATUS[r.status] ?? r.status}</Text>
                    {r.duracaoSeg != null && r.status === "concluida" && <Text style={styles.sub}>{duracaoTxt(r.duracaoSeg)}</Text>}
                  </View>
                  {!!resumo && <Feather name={exp ? "chevron-up" : "chevron-down"} size={16} color={colors.textSecondary} />}
                </View>
                {exp && !!resumo && (
                  <View style={{ gap: 4, marginTop: 8 }}>
                    {!!resumo.notas && <Text style={styles.obs}>{resumo.notas}</Text>}
                    {!!resumo.meta && <Text style={styles.sub}>Meta combinada: {resumo.meta.kcal ?? "—"} kcal · {((resumo.meta.aguaMl ?? 0) / 1000).toLocaleString("pt-BR")} L de água</Text>}
                    {!!resumo.focos?.length && <Text style={styles.sub}>Assuntos: {resumo.focos.join(", ")}</Text>}
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}

      {editor && <EditorReuniao colors={colors} styles={styles} editor={editor} aoFechar={() => setEditor(null)} aoSalvo={() => { setEditor(null); feedback.sucesso("Reunião salva"); carregar(); }} />}
    </View>
  );
}

function parseResumo(t: string | null): { notas?: string; meta?: { kcal?: number; aguaMl?: number }; focos?: string[] } | null {
  if (!t) return null;
  try { const j = JSON.parse(t); return j && typeof j === "object" ? j : null; } catch { return null; }
}

/** Marcar ou remarcar: paciente, dia (próximos 14), horário e duração. Sem dependência nativa de calendário. */
function EditorReuniao({ colors, styles, editor, aoFechar, aoSalvo }: { colors: Cores; styles: ReturnType<typeof criarStyles>; editor: { remarcar?: ReuniaoMarcada; vinculoId?: string }; aoFechar: () => void; aoSalvo: () => void }) {
  const base = editor.remarcar ? new Date(editor.remarcar.quando) : null;
  const dias = useMemo(() => Array.from({ length: 14 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i); d.setHours(0, 0, 0, 0); return d; }), []);
  const [pacientes, setPacientes] = useState<PacienteDoNutri[] | null>(null);
  const [vinculoId, setVinculoId] = useState<string | undefined>(editor.remarcar?.vinculoId ?? editor.vinculoId);
  const [dia, setDia] = useState(() => { const alvo = base ?? new Date(); const i = dias.findIndex((d) => mesmoDia(d, alvo)); return Math.max(0, i); });
  const [minutos, setMinutos] = useState(() => { if (base) return base.getHours() * 60 + base.getMinutes(); const n = new Date(Date.now() + 3600000); return n.getHours() * 60 + Math.ceil(n.getMinutes() / 15) * 15; });
  const [duracao, setDuracao] = useState(editor.remarcar?.duracaoMin ?? 30);
  const [obs, setObs] = useState(editor.remarcar?.observacao ?? "");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");

  React.useEffect(() => {
    if (editor.remarcar) return;
    listarPacientes().then((l) => setPacientes(l.filter((p) => p.status === "ativo" && p.paciente))).catch(() => setPacientes([]));
  }, [editor.remarcar]);

  const quando = useMemo(() => { const d = new Date(dias[dia]); d.setMinutes(Math.min(23 * 60 + 45, Math.max(0, minutos))); return d; }, [dias, dia, minutos]);
  const passou = quando.getTime() < Date.now() - 60000;
  const passo = (delta: number) => setMinutos((m) => (m + delta + 1440) % 1440);

  async function salvar() {
    if (!vinculoId) { setErro("Escolha o paciente."); return; }
    if (passou) { setErro("Esse horário já passou."); return; }
    setSalvando(true); setErro("");
    try {
      const d = { vinculoId, quando, duracaoMin: duracao, observacao: obs.trim() || undefined };
      if (editor.remarcar) await remarcarReuniao(editor.remarcar.id, d); else await marcarReuniao(d);
      aoSalvo();
    } catch (e) {
      setErro(erroDaApi(e, "Não foi possível salvar. Confira a conexão."));
      setSalvando(false);
    }
  }

  return (
    <Modal transparent animationType="slide" onRequestClose={aoFechar} statusBarTranslucent>
      <View style={styles.fundoModal}>
        <TouchableOpacity style={{ flex: 1 }} activeOpacity={1} onPress={aoFechar} accessibilityLabel="Fechar" />
        <View style={styles.folha}>
          <View style={styles.puxador} />
          <Text style={styles.folhaTitulo}>{editor.remarcar ? "Remarcar reunião" : "Marcar reunião"}</Text>
          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 14, paddingBottom: 8 }}>
            {!editor.remarcar && (
              <View style={{ gap: 6 }}>
                <Text style={styles.rotulo}>Paciente</Text>
                {pacientes === null ? <ActivityIndicator color={colors.primary} /> : pacientes.length === 0 ? <Text style={styles.sub}>Você ainda não tem pacientes vinculados.</Text> : (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                    {pacientes.map((p) => (
                      <TouchableOpacity key={p.vinculoId} onPress={() => setVinculoId(p.vinculoId)} style={[styles.chip, vinculoId === p.vinculoId && styles.chipOn]} accessibilityRole="button" accessibilityState={{ selected: vinculoId === p.vinculoId }}>
                        <Text style={[styles.chipTxt, vinculoId === p.vinculoId && styles.chipTxtOn]}>{p.paciente?.nome ?? p.paciente?.email}</Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                )}
              </View>
            )}
            <View style={{ gap: 6 }}>
              <Text style={styles.rotulo}>Dia</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {dias.map((d, i) => (
                  <TouchableOpacity key={i} onPress={() => setDia(i)} style={[styles.dia, dia === i && styles.chipOn]} accessibilityRole="button" accessibilityState={{ selected: dia === i }}>
                    <Text style={[styles.diaSem, dia === i && styles.chipTxtOn]}>{i === 0 ? "hoje" : DIAS_SEMANA[d.getDay()]}</Text>
                    <Text style={[styles.diaNum, dia === i && styles.chipTxtOn]}>{d.getDate()}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
            <View style={{ gap: 6 }}>
              <Text style={styles.rotulo}>Horário</Text>
              <View style={styles.relogio}>
                <TouchableOpacity style={styles.passoBt} onPress={() => passo(-60)} onLongPress={() => passo(-60)} accessibilityLabel="Uma hora a menos"><Text style={styles.passoTxt}>−1 h</Text></TouchableOpacity>
                <TouchableOpacity style={styles.passoBt} onPress={() => passo(-15)} accessibilityLabel="Quinze minutos a menos"><Text style={styles.passoTxt}>−15</Text></TouchableOpacity>
                <Text style={styles.relogioTxt}>{hora(quando)}</Text>
                <TouchableOpacity style={styles.passoBt} onPress={() => passo(15)} accessibilityLabel="Quinze minutos a mais"><Text style={styles.passoTxt}>+15</Text></TouchableOpacity>
                <TouchableOpacity style={styles.passoBt} onPress={() => passo(60)} accessibilityLabel="Uma hora a mais"><Text style={styles.passoTxt}>+1 h</Text></TouchableOpacity>
              </View>
            </View>
            <View style={{ gap: 6 }}>
              <Text style={styles.rotulo}>Duração</Text>
              <View style={{ flexDirection: "row", gap: 8 }}>
                {DURACOES.map((m) => (
                  <TouchableOpacity key={m} onPress={() => setDuracao(m)} style={[styles.chip, duracao === m && styles.chipOn]} accessibilityRole="button" accessibilityState={{ selected: duracao === m }}>
                    <Text style={[styles.chipTxt, duracao === m && styles.chipTxtOn]}>{m} min</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
            <View style={{ gap: 6 }}>
              <Text style={styles.rotulo}>Recado para o paciente (opcional)</Text>
              <TextInput value={obs} onChangeText={setObs} maxLength={300} placeholder="Ex.: traga o diário da semana" placeholderTextColor={colors.textSecondary} style={styles.campo} multiline />
            </View>
            {!!erro && <Text style={styles.erro}>{erro}</Text>}
            <Toque style={[styles.btn, styles.btnPrimario, { justifyContent: "center", paddingVertical: 14 }, (salvando || passou) && { opacity: 0.55 }]} disabled={salvando} onPress={salvar} accessibilityRole="button">
              {salvando ? <ActivityIndicator color={colors.textoSobreMarca} /> : <Text style={[styles.btnTxt, { color: colors.textoSobreMarca }]}>{editor.remarcar ? "Salvar novo horário" : `Marcar para ${rotuloDia(quando).toLowerCase()} às ${hora(quando)}`}</Text>}
            </Toque>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const criarStyles = (c: Cores) => StyleSheet.create({
  tela: { flex: 1, backgroundColor: c.background },
  topo: { flexDirection: "row", alignItems: "center", gap: 12, paddingTop: 56, paddingHorizontal: 20, paddingBottom: 12 },
  voltar: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center", ...vidro(c) },
  titulo: { flex: 1, fontSize: 22, fontWeight: "800", color: c.textPrimary },
  novo: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: c.botao, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 14 },
  novoTxt: { color: c.textoSobreMarca, fontWeight: "800", fontSize: 13 },
  secao: { fontSize: 13, fontWeight: "800", color: c.textSecondary, textTransform: "uppercase", letterSpacing: 0.8 },
  card: { borderRadius: 20, padding: 14, gap: 10, ...vidro(c) },
  linha: { flexDirection: "row", alignItems: "center", gap: 12 },
  data: { width: 52, height: 56, borderRadius: 14, backgroundColor: c.primaryLight + "33", alignItems: "center", justifyContent: "center" },
  dataDia: { fontSize: 20, fontWeight: "800", color: c.primary },
  dataMes: { fontSize: 11, fontWeight: "700", color: c.primary, textTransform: "uppercase" },
  nome: { fontSize: 15, fontWeight: "800", color: c.textPrimary },
  sub: { fontSize: 12, color: c.textSecondary, lineHeight: 17 },
  obs: { fontSize: 13, color: c.textPrimary, lineHeight: 19, fontStyle: "italic" },
  selo: { fontSize: 12, fontWeight: "800", color: c.textSecondary },
  acoes: { flexDirection: "row", alignItems: "center", gap: 8 },
  btn: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 12, borderWidth: 1, borderColor: c.border },
  btnPrimario: { backgroundColor: c.botao, borderColor: c.botao, flex: 1, justifyContent: "center" },
  btnTxt: { fontSize: 13, fontWeight: "800", color: c.textPrimary },
  erro: { color: c.erroTexto, fontSize: 13, lineHeight: 18 },
  fundoModal: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" },
  folha: { backgroundColor: c.surface, borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 20, paddingTop: 10, maxHeight: "88%" },
  puxador: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: c.border, marginBottom: 12 },
  folhaTitulo: { fontSize: 18, fontWeight: "800", color: c.textPrimary, marginBottom: 12 },
  rotulo: { fontSize: 12, fontWeight: "800", color: c.textSecondary, textTransform: "uppercase", letterSpacing: 0.6 },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 14, borderWidth: 1, borderColor: c.border },
  chipOn: { backgroundColor: c.botao, borderColor: c.botao },
  chipTxt: { fontSize: 13, fontWeight: "700", color: c.textPrimary },
  chipTxtOn: { color: c.textoSobreMarca },
  dia: { width: 54, paddingVertical: 8, borderRadius: 14, borderWidth: 1, borderColor: c.border, alignItems: "center" },
  diaSem: { fontSize: 11, fontWeight: "700", color: c.textSecondary, textTransform: "uppercase" },
  diaNum: { fontSize: 18, fontWeight: "800", color: c.textPrimary },
  relogio: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 6 },
  relogioTxt: { fontSize: 30, fontWeight: "800", color: c.textPrimary, fontVariant: ["tabular-nums"] },
  passoBt: { minWidth: 46, paddingVertical: 10, paddingHorizontal: 8, borderRadius: 12, borderWidth: 1, borderColor: c.border, alignItems: "center" },
  passoTxt: { fontSize: 13, fontWeight: "800", color: c.textPrimary },
  campo: { borderWidth: 1, borderColor: c.border, borderRadius: 14, padding: 12, minHeight: 64, color: c.textPrimary, fontSize: 14, textAlignVertical: "top" },
});
