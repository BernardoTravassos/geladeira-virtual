import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PermissionsAndroid, Platform, ScrollView, StatusBar, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { gravarConsulta, tokenDaReuniao } from "../services/nutri";
import { encerrarReuniaoNoServidor } from "../services/agenda";
import { chaveData } from "../utils/dia";
import { codificar, decodificar, fmtL, resumoDoDia, TOPICO, type EstadoPainel, type Fechamento, type Mensagem, type MetaCombinada, type ResumoDia } from "../utils/reuniaoDados";
import { Chip, HUD, Vidro } from "../components/reuniao/hud";
import Ladrilho from "../components/reuniao/Ladrilho";
import PainelNutri, { NotasNutri } from "../components/reuniao/PainelNutri";
import PainelPaciente, { AvisoDaNutri } from "../components/reuniao/PainelPaciente";
import ReuniaoJitsi from "./ReuniaoJitsi";
import { canalGiro } from "../utils/corpo";
import { aplicarComando, coletarDados, type Comando, type DadosPaciente } from "../utils/reuniaoEdicao";

/**
 * Reunião por vídeo com a cara do app: o vídeo e o áudio passam pelo LiveKit,
 * mas toda a tela é nossa, inclusive o painel de dados do paciente.
 *
 * O LiveKit usa módulos nativos de WebRTC, que não existem no Expo Go. Por
 * isso são carregados aqui com require: sem eles (Expo Go), a tela cai na sala
 * do Jitsi pela WebView, e o resto do app não é afetado.
 */
function carregarLivekit(): null | { Room: any; RoomEvent: any; Track: any; VideoTrack: any; AudioSession: any } {
  try {
    const rn = require("@livekit/react-native");
    const lk = require("livekit-client");
    if (!rn?.AudioSession || !rn?.VideoTrack) return null;
    rn.registerGlobals();
    return { Room: lk.Room, RoomEvent: lk.RoomEvent, Track: lk.Track, VideoTrack: rn.VideoTrack, AudioSession: rn.AudioSession };
  } catch {
    return null;
  }
}

const LK = carregarLivekit();

export default function ReuniaoScreen(props: any) {
  if (!LK) return <ReuniaoJitsi {...props} />;
  return <ReuniaoNativa {...props} />;
}

type Fase = "conectando" | "aguardando" | "emChamada" | "erro" | "encerrada";
const ALTURA_CONTROLES = 98;

const iniciais = (nome?: string) => (nome ?? "?").replace(/^(Dra?\.?)\s+/i, "").split(" ").filter(Boolean).slice(0, 2).map((x) => x[0].toUpperCase()).join("") || "?";
const formatarTempo = (seg: number) => `${String(Math.floor(seg / 60)).padStart(2, "0")}:${String(seg % 60).padStart(2, "0")}`;
const NOME_ALVO: Record<string, string> = { kcal: "Calorias", agua: "Água", treino: "Treino", macros: "Macros", refeicao: "Plano" };
const PAINEL_INICIAL: EstadoPainel = { aberto: false, aba: "hoje" };

/** Envia por uma sala específica (o ouvinte de dados nasce antes de `enviar` existir). */
function publicar(room: any, m: Mensagem) {
  try { room.localParticipant?.publishData(codificar(m), { reliable: true, topic: TOPICO }); } catch {}
}

function ReuniaoNativa({ route, navigation }: any) {
  const insets = useSafeAreaInsets();
  const { height: alturaTela } = useWindowDimensions(); // hooks ficam sempre antes dos returns condicionais
  const { vinculoId, perfil } = route.params as { vinculoId: string; nome?: string; perfil?: any };
  const { Room, RoomEvent, Track, VideoTrack, AudioSession } = LK!;

  const sala = useRef<any>(null);
  const reuniaoId = useRef<string | null>(null);
  const segundosRef = useRef(0);
  const [fase, setFase] = useState<Fase>("conectando");
  const [erro, setErro] = useState("");
  const [, repintar] = useState(0);
  const [segundos, setSegundos] = useState(0);
  const [tentativa, setTentativa] = useState(0);
  const [dados, setDados] = useState<{ papel: string; pacienteId: string; nomeNutri: string; nomePaciente: string } | null>(null);
  const ehNutri = dados?.papel === "nutricionista";

  // Painel de dados e o que os dois lados trocam durante a chamada
  const [estadoPainel, setEstadoPainel] = useState<EstadoPainel>(PAINEL_INICIAL);
  const estadoRef = useRef<EstadoPainel>(PAINEL_INICIAL);
  const [abertoLocal, setAbertoLocal] = useState(false); // paciente abriu o "Meu dia" por conta própria
  const [dispensado, setDispensado] = useState(false); // paciente fechou o popup que a nutricionista abriu
  const [notasAbertas, setNotasAbertas] = useState(false);
  const [resumo, setResumo] = useState<ResumoDia | null>(null);
  const [metaCombinada, setMetaCombinada] = useState<MetaCombinada | undefined>();
  const [avisoMeta, setAvisoMeta] = useState<MetaCombinada | null>(null);
  const [notas, setNotas] = useState("");
  const [focos, setFocos] = useState<string[]>([]);
  const [fechamento, setFechamento] = useState<Fechamento | null>(null);
  const [salvo, setSalvo] = useState<"nao" | "ok" | "erro">("nao");

  // Edição durante a conversa
  const [dadosPaciente, setDadosPaciente] = useState<DadosPaciente | null>(null);
  const [situacao, setSituacao] = useState<{ ok: boolean; texto: string } | null>(null);
  const [avisoEdicao, setAvisoEdicao] = useState("");
  const filaComandos = useRef<Promise<unknown>>(Promise.resolve());

  const bump = useCallback(() => repintar((n) => n + 1), []);

  const enviar = useCallback((m: Mensagem) => {
    try { sala.current?.localParticipant?.publishData(codificar(m), { reliable: true, topic: TOPICO }); } catch {}
  }, []);

  useEffect(() => {
    let vivo = true;
    const room = new Room({ adaptiveStream: true, dynacast: true });
    sala.current = room;
    setFase("conectando");
    setErro("");

    (async () => {
      try {
        if (Platform.OS === "android") {
          const r = await PermissionsAndroid.requestMultiple([PermissionsAndroid.PERMISSIONS.CAMERA, PermissionsAndroid.PERMISSIONS.RECORD_AUDIO]);
          if (r["android.permission.CAMERA"] !== "granted" || r["android.permission.RECORD_AUDIO"] !== "granted") {
            throw new Error("Libere a câmera e o microfone nas configurações do celular para entrar na reunião.");
          }
        }
        const d = await tokenDaReuniao(vinculoId);
        if (!vivo) return;
        reuniaoId.current = d.reuniaoId ?? null;
        setDados({ papel: d.papel, pacienteId: d.pacienteId, nomeNutri: d.nomeNutri, nomePaciente: d.nomePaciente });

        [RoomEvent.ParticipantConnected, RoomEvent.ParticipantDisconnected, RoomEvent.TrackSubscribed, RoomEvent.TrackUnsubscribed,
          RoomEvent.TrackMuted, RoomEvent.TrackUnmuted, RoomEvent.LocalTrackPublished, RoomEvent.LocalTrackUnpublished, RoomEvent.ActiveSpeakersChanged].forEach((e) => room.on(e, bump));
        room.on(RoomEvent.Disconnected, () => { if (vivo) setFase((f) => (f === "erro" ? f : "encerrada")); });
        room.on(RoomEvent.DataReceived, (payload: Uint8Array, _p: any, _k: any, topico?: string) => {
          if (!vivo || (topico && topico !== TOPICO)) return;
          const m = decodificar(payload);
          if (!m) return;
          if (m.t === "resumo") setResumo(m.d);
          else if (m.t === "painel") { setEstadoPainel(m.d); if (!m.d.aberto) setDispensado(false); }
          else if (m.t === "giro") canalGiro.emitir(m.d);
          else if (m.t === "dados") setDadosPaciente(m.d);
          else if (m.t === "resposta") setSituacao(m.d);
          else if (m.t === "comando") {
            // Só o celular do paciente grava, e um comando por vez, na ordem em que chegam.
            if (d.papel !== "paciente") return;
            filaComandos.current = filaComandos.current.then(async () => {
              let resposta: { ok: boolean; texto: string };
              try {
                const aviso = await aplicarComando(m.d);
                if (vivo) setAvisoEdicao(`${d.nomeNutri.split(" ")[0]}: ${aviso}`);
                resposta = { ok: true, texto: "✓ Salvo no app do paciente." };
              } catch (e: any) {
                resposta = { ok: false, texto: e?.message || "Não foi possível salvar no app do paciente." };
              }
              const novos = await coletarDados().catch(() => null);
              if (novos && vivo) setDadosPaciente(novos);
              if (novos) publicar(room, { t: "dados", d: novos });
              publicar(room, { t: "resposta", d: resposta });
              const r = await resumoDoDia().catch(() => null);
              if (r) { if (vivo) setResumo(r); publicar(room, { t: "resumo", d: r }); }
            });
          }
          else if (m.t === "meta") { setMetaCombinada(m.d); setAvisoMeta(m.d); }
          else if (m.t === "fim") { setFechamento(m.d); setFase("encerrada"); room.disconnect().catch?.(() => {}); }
        });

        await AudioSession.startAudioSession();
        await room.connect(d.url, d.token);
        if (!vivo) return;
        await room.localParticipant.setMicrophoneEnabled(true);
        await room.localParticipant.setCameraEnabled(true);
        setFase(room.remoteParticipants.size > 0 ? "emChamada" : "aguardando");
        bump();
      } catch (e: any) {
        if (!vivo) return;
        const status = e?.response?.status;
        setErro(
          status === 503 ? "A reunião por vídeo ainda não foi ativada no servidor."
            : status === 404 ? "Esta reunião não está mais disponível. O acompanhamento foi encerrado."
            : e?.message && !e?.response ? e.message
            : "Não foi possível entrar na reunião. Confira a internet e tente de novo.",
        );
        setFase("erro");
      }
    })();

    return () => {
      vivo = false;
      room.disconnect().catch?.(() => {});
      AudioSession.stopAudioSession().catch?.(() => {});
    };
  }, [vinculoId, tentativa, bump]); // eslint-disable-line react-hooks/exhaustive-deps

  const room = sala.current;
  const outro = room ? [...room.remoteParticipants.values()][0] : undefined;
  useEffect(() => {
    if (fase === "aguardando" && outro) setFase("emChamada");
    if (fase === "emChamada" && !outro) setFase("aguardando");
  }, [outro, fase]);

  useEffect(() => {
    if (fase !== "emChamada") return;
    const t = setInterval(() => { segundosRef.current += 1; setSegundos((s) => s + 1); }, 1000);
    return () => clearInterval(t);
  }, [fase]);

  // Paciente: lê os próprios números e manda para a nutricionista (ao entrar, a cada 12 s e quando ela chega)
  const publicarResumo = useCallback(async () => {
    const r = await resumoDoDia().catch(() => null);
    if (!r) return;
    setResumo(r);
    enviar({ t: "resumo", d: r });
    const d = await coletarDados().catch(() => null);
    if (d) { setDadosPaciente(d); enviar({ t: "dados", d }); }
  }, [enviar]);

  const comandar = useCallback((c: Comando) => {
    if (!sala.current || sala.current.remoteParticipants.size === 0) {
      setSituacao({ ok: false, texto: c.op === "plano" ? "✓ Salvo. O paciente recebe quando abrir o app." : "O paciente precisa estar na chamada para salvar." });
      return;
    }
    setSituacao({ ok: true, texto: "Salvando…" });
    enviar({ t: "comando", d: c });
  }, [enviar]);

  useEffect(() => {
    if (!avisoEdicao) return;
    const t = setTimeout(() => setAvisoEdicao(""), 6000);
    return () => clearTimeout(t);
  }, [avisoEdicao]);
  useEffect(() => {
    if (!dados || ehNutri || (fase !== "aguardando" && fase !== "emChamada")) return;
    publicarResumo();
    const t = setInterval(publicarResumo, 12000);
    return () => clearInterval(t);
  }, [dados, ehNutri, fase, publicarResumo]);
  useEffect(() => { if (!ehNutri && outro) publicarResumo(); }, [outro?.identity]); // eslint-disable-line react-hooks/exhaustive-deps

  // A meta nova aparece por um tempo e some sozinha
  useEffect(() => {
    if (!avisoMeta) return;
    const t = setTimeout(() => setAvisoMeta(null), 12000);
    return () => clearTimeout(t);
  }, [avisoMeta]);

  const local = room?.localParticipant;
  const refCamera = (p: any) => {
    const pub = p?.getTrackPublication?.(Track.Source.Camera);
    return pub && pub.track && !pub.isMuted ? { participant: p, publication: pub, source: Track.Source.Camera } : undefined;
  };
  const videoOutro = outro ? refCamera(outro) : undefined;
  const videoEu = local ? refCamera(local) : undefined;
  const micLigado = !!local?.isMicrophoneEnabled;
  const camLigada = !!local?.isCameraEnabled;
  const [frontal, setFrontal] = useState(true);

  async function alternarMic() { await local?.setMicrophoneEnabled(!micLigado); bump(); }
  async function alternarCamera() { await local?.setCameraEnabled(!camLigada); bump(); }
  async function virarCamera() {
    const pub = local?.getTrackPublication?.(Track.Source.Camera);
    const prox = !frontal;
    try { await pub?.videoTrack?.restartTrack({ facingMode: prox ? "user" : "environment" }); setFrontal(prox); } catch {}
  }

  // Nutricionista: cada mexida no painel vai para o paciente, que vê o mesmo ao vivo
  const mudarPainel = useCallback((patch: Partial<EstadoPainel>) => {
    const novo = { ...estadoRef.current, ...patch };
    estadoRef.current = novo;
    setEstadoPainel(novo);
    enviar({ t: "painel", d: novo });
    const falou = patch.aba === "corpo" || patch.corpo ? "Corpo 3D" : patch.alvo ? NOME_ALVO[patch.alvo] : patch.sel != null && patch.sel >= 0 ? `Plano · ${novo.plano?.[patch.sel]?.nome ?? "refeição"}` : patch.combinada ? "Metas" : null;
    if (falou) setFocos((l) => (l.includes(falou) ? l : [...l, falou]));
  }, [enviar]);
  const alternarPainel = () => {
    if (ehNutri) mudarPainel({ aberto: !estadoRef.current.aberto });
    else { setAbertoLocal((v) => !v); setDispensado(false); }
  };
  // quem entra depois já recebe o painel como está
  useEffect(() => { if (ehNutri && outro && estadoRef.current.aberto) enviar({ t: "painel", d: estadoRef.current }); }, [outro?.identity]); // eslint-disable-line react-hooks/exhaustive-deps
  const painelVisivelPaciente = !ehNutri && ((estadoPainel.aberto && !dispensado) || abertoLocal);
  const fecharPaciente = () => { setAbertoLocal(false); if (estadoPainel.aberto) setDispensado(true); };
  const combinarMeta = (m: MetaCombinada) => { setMetaCombinada(m); enviar({ t: "meta", d: m }); };

  // Nutricionista: encerrar manda o fechamento ao paciente e guarda o resumo no prontuário dele
  async function encerrar() {
    // Quem fecha a reunião no histórico é o nutricionista; o paciente só sai (a sala continua para o outro).
    if (!ehNutri || !dados) {
      if (ehNutri && reuniaoId.current) encerrarReuniaoNoServidor(reuniaoId.current, segundosRef.current).catch(() => {});
      navigation.goBack();
      return;
    }
    const f: Fechamento = { notas: notas.trim(), meta: metaCombinada, focos, duracaoSeg: segundos, nutricionista: dados.nomeNutri };
    setFechamento(f);
    const temConteudo = !!f.notas || !!f.meta || f.focos.length > 0;
    if (temConteudo) {
      enviar({ t: "fim", d: f });
      try { await gravarConsulta(dados.pacienteId, chaveData(new Date()), { ...f, quando: new Date().toISOString() }); setSalvo("ok"); }
      catch { setSalvo("erro"); }
    }
    if (reuniaoId.current) encerrarReuniaoNoServidor(reuniaoId.current, segundos, temConteudo ? { ...f, quando: new Date().toISOString() } : undefined).catch(() => {});
    setFase("encerrada");
    room?.disconnect().catch?.(() => {});
  }
  const sair = () => navigation.goBack();

  const styles = useMemo(() => criarStyles(), []);
  const nomeOutro = (ehNutri ? dados?.nomePaciente : dados?.nomeNutri) || outro?.name || "Participante";
  const nomePaciente = dados?.nomePaciente ?? "Paciente";

  if (fase === "erro") {
    return (
      <LinearGradient colors={["#14382A", "#0B1F17"]} style={[styles.tela, styles.centro, { paddingTop: insets.top }]}>
        <View style={styles.avatarGrande}><Feather name="video-off" size={34} color="#fff" /></View>
        <Text style={styles.tituloCentro}>Não foi possível entrar</Text>
        <Text style={styles.textoCentro}>{erro}</Text>
        <TouchableOpacity style={styles.botaoPrimario} onPress={() => setTentativa((n) => n + 1)} accessibilityRole="button"><Text style={styles.botaoPrimarioTxt}>Tentar de novo</Text></TouchableOpacity>
        <TouchableOpacity style={styles.botaoSecundario} onPress={sair} accessibilityRole="button"><Text style={styles.botaoSecundarioTxt}>Voltar ao app</Text></TouchableOpacity>
      </LinearGradient>
    );
  }

  if (fase === "encerrada") {
    const f = fechamento;
    return (
      <LinearGradient colors={["#14382A", "#06130D"]} style={[styles.tela, { paddingTop: insets.top + 24 }]}>
        <ScrollView contentContainerStyle={{ padding: 20, gap: 14, paddingBottom: insets.bottom + 24 }}>
          <View style={{ alignItems: "center", gap: 8 }}>
            <View style={styles.avatarGrande}><Feather name="check" size={34} color={HUD.verde} /></View>
            <Text style={styles.tituloCentro}>Reunião encerrada</Text>
            <Text style={styles.textoCentro}>Duração: {formatarTempo(f?.duracaoSeg ?? segundos)}</Text>
          </View>
          {f && (f.notas || f.meta || f.focos.length > 0) ? (
            <Vidro brilho={HUD.verde} style={{ gap: 10 }}>
              <Text style={styles.resumoTitulo}>Resumo da consulta</Text>
              {!!f.meta && <Text style={styles.resumoTxt}>🎯 Meta combinada: {f.meta.kcal?.toLocaleString("pt-BR")} kcal · {fmtL(f.meta.aguaMl ?? 0)} de água</Text>}
              {f.focos.length > 0 && <Text style={styles.resumoTxt}>👀 Falamos de: {f.focos.join(", ")}</Text>}
              {!!f.notas && <Text style={styles.resumoTxt}>📝 {f.notas}</Text>}
              {ehNutri && salvo === "ok" && <Text style={[styles.resumoTxt, { color: HUD.verde }]}>✓ Resumo salvo no prontuário de {nomePaciente.split(" ")[0]}.</Text>}
              {ehNutri && salvo === "erro" && <Text style={[styles.resumoTxt, { color: HUD.rosa }]}>Não consegui salvar o resumo no servidor. Anote o que combinaram.</Text>}
              {!ehNutri && <Text style={styles.resumoNota}>Com {f.nutricionista}.</Text>}
            </Vidro>
          ) : <Text style={styles.textoCentro}>Nada foi anotado nesta reunião.</Text>}
          <TouchableOpacity style={styles.botaoPrimario} onPress={sair} accessibilityRole="button"><Text style={styles.botaoPrimarioTxt}>Voltar ao app</Text></TouchableOpacity>
        </ScrollView>
      </LinearGradient>
    );
  }

  const fundoSheet = insets.bottom + ALTURA_CONTROLES;
  const painelAbertoAgora = ehNutri ? estadoPainel.aberto || notasAbertas : painelVisivelPaciente;
  // com o painel aberto, os ladrilhos ocupam só a metade de cima (a outra metade é do painel)
  const areaLadrilhoBottom = painelAbertoAgora ? fundoSheet + Math.round((alturaTela - fundoSheet) * 0.5) + 8 : fundoSheet + 4;
  // a aba Corpo ocupa quase toda a tela: o vídeo some de vista (o áudio segue) até ela fechar
  const corpoCobreVideo = painelAbertoAgora && !notasAbertas && estadoPainel.aba === "corpo";
  return (
    <View style={[styles.tela, { backgroundColor: "#0B1F17" }]}>
      <StatusBar barStyle="light-content" />
      {/* Ladrilhos, estilo Discord: um quadro por pessoa. Com o painel aberto, ficam lado a lado na metade de cima. */}
      <View style={[styles.ladrilhos, { top: insets.top + 52, bottom: areaLadrilhoBottom, flexDirection: painelAbertoAgora ? "row" : "column", opacity: corpoCobreVideo ? 0 : 1 }]} pointerEvents={corpoCobreVideo ? "none" : "auto"}>
        {outro ? (
          <Ladrilho VideoTrack={VideoTrack} videoRef={videoOutro} nome={nomeOutro} mudo={!outro.isMicrophoneEnabled} falando={!!outro.isSpeaking} compacto={painelAbertoAgora} />
        ) : (
          <Ladrilho VideoTrack={VideoTrack} nome={fase === "conectando" ? "a sala" : nomeOutro} aguardando compacto={painelAbertoAgora} />
        )}
        {local && <Ladrilho VideoTrack={VideoTrack} videoRef={videoEu} nome={dados?.papel === "nutricionista" ? dados.nomeNutri : nomePaciente} voce mudo={!micLigado} falando={!!local.isSpeaking} espelhar={frontal} compacto={painelAbertoAgora} />}
      </View>

      <LinearGradient colors={["rgba(0,0,0,0.55)", "transparent"]} style={[styles.topo, { paddingTop: insets.top + 8 }]} pointerEvents="box-none">
        <View style={styles.selo}>
          <View style={[styles.ponto, fase === "emChamada" && { backgroundColor: HUD.verde }]} />
          <Text style={styles.seloTxt}>{fase === "emChamada" ? `${nomeOutro.split(" ")[0]} · ${formatarTempo(segundos)}` : "Reunião"}</Text>
        </View>
      </LinearGradient>

      {/* Indicadores sempre à vista: tocar abre o painel */}
      {resumo && (fase === "emChamada" || fase === "aguardando") && (
        <View style={[styles.chips, { top: insets.top + 56 }]}>
          <Chip icone="zap" cor={HUD.verde} texto={`${resumo.kcal.toLocaleString("pt-BR")} / ${(metaCombinada?.kcal ?? resumo.metaKcal).toLocaleString("pt-BR")} kcal`} onPress={alternarPainel} />
          <Chip icone="droplet" cor={HUD.ciano} texto={`${fmtL(resumo.aguaMl)} / ${fmtL(metaCombinada?.aguaMl ?? resumo.metaAguaMl)}`} onPress={alternarPainel} />
          {resumo.treinoMin > 0 && <Chip icone="activity" cor={HUD.ambar} texto={`${resumo.treinoMin} min treino`} onPress={alternarPainel} />}
        </View>
      )}

      {/* Destaque da nutricionista / meta nova, sobre o vídeo do paciente */}
      {!ehNutri && !painelVisivelPaciente && <AvisoDaNutri foco={null} meta={avisoMeta} aoDispensar={() => setAvisoMeta(null)} bottom={fundoSheet + 8} />}

      {/* Controles, com nome embaixo de cada botão */}
      <View style={[styles.controles, { paddingBottom: Math.max(insets.bottom, 14) + 6 }]}>
        <Botao icone={micLigado ? "mic" : "mic-off"} ativo={micLigado} onPress={alternarMic} rotulo={micLigado ? "Mudo" : "Ativar"} styles={styles} />
        <Botao icone={camLigada ? "video" : "video-off"} ativo={camLigada} onPress={alternarCamera} rotulo="Câmera" styles={styles} />
        <Botao icone={ehNutri ? "layers" : "activity"} ativo={!(ehNutri ? estadoPainel.aberto : painelVisivelPaciente)} onPress={alternarPainel} rotulo={ehNutri ? "Painel" : "Meu dia"} styles={styles} destaque />
        {ehNutri && <Botao icone="edit-3" ativo={!notasAbertas} onPress={() => { setNotasAbertas((v) => !v); if (estadoRef.current.aberto) mudarPainel({ aberto: false }); }} rotulo="Notas" styles={styles} />}
        <Botao icone="refresh-cw" ativo onPress={virarCamera} rotulo="Virar" styles={styles} />
        <View style={styles.botaoCol}>
          <TouchableOpacity style={[styles.botao, styles.encerrar]} onPress={encerrar} accessibilityRole="button" accessibilityLabel="Encerrar reunião"><Feather name="phone-off" size={22} color="#fff" /></TouchableOpacity>
          <Text style={styles.botaoRot}>Encerrar</Text>
        </View>
      </View>

      {ehNutri && dados && (
        <>
          <PainelNutri aberta={estadoPainel.aberto} aoFechar={() => mudarPainel({ aberto: false })} bottom={fundoSheet} pacienteId={dados.pacienteId} nomePaciente={nomePaciente} perfil={perfil ?? null}
            resumo={resumo} estado={estadoPainel} aoMudar={mudarPainel} metaCombinada={metaCombinada} aoCombinar={combinarMeta}
            dados={outro ? dadosPaciente : null} aoComando={comandar} situacao={situacao} aoSituacao={setSituacao} aoGirar={(g) => enviar({ t: "giro", d: Math.round(g * 10) / 10 })} />
          <NotasNutri aberta={notasAbertas} aoFechar={() => setNotasAbertas(false)} bottom={fundoSheet} notas={notas} aoMudar={setNotas} focos={focos} />
        </>
      )}
      {!ehNutri && <PainelPaciente aberta={painelVisivelPaciente} aoFechar={fecharPaciente} bottom={fundoSheet} resumo={resumo} meta={metaCombinada} estado={estadoPainel} dados={dadosPaciente} />}
      {!!avisoEdicao && <View style={[styles.avisoEdicao, { top: insets.top + 8 }]} pointerEvents="none"><Text style={styles.avisoEdicaoTxt}>{avisoEdicao}</Text></View>}
    </View>
  );
}

function Botao({ icone, ativo, onPress, rotulo, styles, destaque }: { icone: any; ativo: boolean; onPress: () => void; rotulo: string; styles: any; destaque?: boolean }) {
  return (
    <View style={styles.botaoCol}>
      <TouchableOpacity style={[styles.botao, !ativo && styles.botaoOff, destaque && styles.botaoDestaque]} onPress={onPress} accessibilityRole="button" accessibilityLabel={rotulo}>
        <Feather name={icone} size={22} color={!ativo ? "#1B1B1B" : destaque ? "#04130C" : "#fff"} />
      </TouchableOpacity>
      <Text style={styles.botaoRot}>{rotulo}</Text>
    </View>
  );
}

const criarStyles = () => StyleSheet.create({
  tela: { flex: 1 },
  avisoEdicao: { position: "absolute", right: 12, left: 150, backgroundColor: "rgba(0,0,0,0.75)", borderRadius: 14, borderWidth: 1, borderColor: HUD.verde, padding: 10 },
  avisoEdicaoTxt: { color: HUD.texto, fontSize: 12, fontWeight: "700" },
  centro: { alignItems: "center", justifyContent: "center", padding: 28, gap: 12 },
  avatarGrande: { width: 96, height: 96, borderRadius: 48, backgroundColor: "rgba(255,255,255,0.14)", alignItems: "center", justifyContent: "center" },
  iniciais: { fontSize: 34, fontWeight: "800", color: "#fff" },
  tituloCentro: { fontSize: 20, fontWeight: "800", color: "#fff", textAlign: "center" },
  textoCentro: { fontSize: 14, color: "rgba(255,255,255,0.75)", textAlign: "center", lineHeight: 20 },
  botaoPrimario: { backgroundColor: HUD.verde, paddingVertical: 13, paddingHorizontal: 28, borderRadius: 16, marginTop: 10, alignSelf: "center" },
  botaoPrimarioTxt: { color: "#04130C", fontWeight: "800", fontSize: 15 },
  botaoSecundario: { paddingVertical: 10 },
  botaoSecundarioTxt: { color: "rgba(255,255,255,0.85)", fontWeight: "700", fontSize: 14 },
  resumoTitulo: { color: HUD.texto, fontSize: 15, fontWeight: "800", letterSpacing: 0.5 },
  resumoTxt: { color: HUD.texto, fontSize: 14, lineHeight: 20 },
  resumoNota: { color: HUD.suave, fontSize: 12 },
  topo: { position: "absolute", top: 0, left: 0, right: 0, paddingHorizontal: 16, paddingBottom: 24 },
  selo: { flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "flex-start", backgroundColor: "rgba(0,0,0,0.4)", paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16 },
  ponto: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#F5B942" },
  seloTxt: { color: "#fff", fontSize: 13, fontWeight: "700" },
  chips: { position: "absolute", left: 18, gap: 6, alignItems: "flex-start" },
  ladrilhos: { position: "absolute", left: 8, right: 8, gap: 8 },
  mini: { position: "absolute", right: 14, width: 104, height: 148, borderRadius: 16, overflow: "hidden", borderWidth: 2, borderColor: "rgba(255,255,255,0.35)", backgroundColor: "#000" },
  controles: { position: "absolute", left: 0, right: 0, bottom: 0, flexDirection: "row", justifyContent: "center", gap: 8, paddingTop: 14 },
  botaoCol: { alignItems: "center", gap: 4 },
  botao: { width: 50, height: 50, borderRadius: 25, backgroundColor: "rgba(255,255,255,0.2)", alignItems: "center", justifyContent: "center" },
  botaoOff: { backgroundColor: "#fff" },
  botaoDestaque: { backgroundColor: HUD.verde, shadowColor: HUD.verde, shadowOpacity: 0.7, shadowRadius: 12, shadowOffset: { width: 0, height: 0 }, elevation: 8 },
  botaoRot: { color: "rgba(255,255,255,0.85)", fontSize: 10, fontWeight: "700" },
  encerrar: { backgroundColor: "#D6455D" },
});
