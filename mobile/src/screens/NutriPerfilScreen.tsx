import FundoVivo from "../components/FundoVivo";
import { useCores } from "../theme/tema";
import { vidro, type Cores } from "../theme/colors";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Modal, TextInput, Image, FlatList,
  Alert, KeyboardAvoidingView, Platform, useWindowDimensions, Animated, Easing,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";

// expo-video é um módulo nativo: num app compilado antes dele existir, o import estoura na hora.
// Carregamos com proteção, para o resto da tela funcionar e o vídeo mostrar um aviso.
let ExpoVideo: typeof import("expo-video") | null = null;
try { ExpoVideo = require("expo-video"); } catch { ExpoVideo = null; }
import { useFocusEffect } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AvatarNutri from "../components/AvatarNutri";
import Estrelas from "../components/Estrelas";
import { useFeedback } from "../components/Feedback";
import {
  apagarPost, avaliarNutricionista, definirFotoPerfil, enviarMidia, escolherMidia, listarAvaliacoes, mensagemDeErro,
  MAX_POSTS, MAX_VIDEO_SEG, MidiaEscolhida, obterNutricionista, PaginaNutri, PostNutri, publicarNoFeed, removerAvaliacao,
  removerFotoPerfil, salvarDescricao, Avaliacao,
} from "../services/diretorio";

const dataBr = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" });
const mmss = (s: number) => `0:${String(s).padStart(2, "0")}`;

/** Página completa de um nutricionista. Para o próprio profissional (id = "me"), também edita. */
export default function NutriPerfilScreen({ navigation, route }: any) {
  const id: string = route.params?.id ?? "me";
  const colors = useCores();
  const styles = useMemo(() => criarStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const feedback = useFeedback();

  const [p, setP] = useState<PaginaNutri | null>(null);
  const [erro, setErro] = useState("");
  const [avals, setAvals] = useState<Avaliacao[]>([]);
  const [fimAvals, setFimAvals] = useState(false);
  const [ocupado, setOcupado] = useState(false);

  const [verPost, setVerPost] = useState<number | null>(null);
  const [editDesc, setEditDesc] = useState<string | null>(null);
  const [novo, setNovo] = useState<{ midia: MidiaEscolhida; legenda: string } | null>(null);
  const [avaliando, setAvaliando] = useState<{ nota: number; comentario: string } | null>(null);

  const entrada = useRef(new Animated.Value(0)).current;
  const carregar = useCallback(async () => {
    try {
      const dados = await obterNutricionista(id);
      setP(dados);
      setErro("");
      const lista = await listarAvaliacoes(dados.id, 0).catch(() => []);
      setAvals(lista);
      setFimAvals(lista.length < 20);
    } catch (e: any) {
      setErro(mensagemDeErro(e, "Não foi possível carregar este perfil."));
    }
  }, [id]);
  useFocusEffect(useCallback(() => { carregar(); }, [carregar]));
  useEffect(() => {
    if (p) Animated.timing(entrada, { toValue: 1, duration: 500, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [!!p]); // eslint-disable-line react-hooks/exhaustive-deps

  async function maisAvaliacoes() {
    if (!p || fimAvals) return;
    const mais = await listarAvaliacoes(p.id, Math.ceil(avals.length / 20)).catch(() => []);
    setAvals((a) => [...a, ...mais]);
    setFimAvals(mais.length < 20);
  }

  /** Executa uma ação de edição mostrando "ocupado" e traduzindo o erro. */
  async function rodar(acao: () => Promise<void>, sucesso?: string) {
    setOcupado(true);
    try {
      await acao();
      await carregar();
      if (sucesso) feedback.sucesso(sucesso);
    } catch (e: any) {
      Alert.alert("Ops", mensagemDeErro(e, "Não foi possível concluir."));
    } finally {
      setOcupado(false);
    }
  }

  async function trocarFoto() {
    try {
      const m = await escolherMidia({ perfil: true });
      if (!m) return;
      await rodar(async () => definirFotoPerfil(await enviarMidia(m, "foto-perfil")), "Foto atualizada");
    } catch (e: any) { Alert.alert("Ops", mensagemDeErro(e, "Não foi possível escolher a foto.")); }
  }

  async function escolherParaFeed() {
    try {
      const m = await escolherMidia({ video: true });
      if (m) setNovo({ midia: m, legenda: "" });
    } catch (e: any) { Alert.alert("Ops", mensagemDeErro(e, "Não foi possível escolher o arquivo.")); }
  }

  async function publicar() {
    if (!novo) return;
    const { midia, legenda } = novo;
    await rodar(async () => { await publicarNoFeed(await enviarMidia(midia, "feed"), midia, legenda); setNovo(null); }, "Publicado!");
  }

  function apagar(post: PostNutri) {
    Alert.alert("Apagar publicação", "Ela some do seu feed e não dá para desfazer.", [
      { text: "Voltar", style: "cancel" },
      { text: "Apagar", style: "destructive", onPress: () => { setVerPost(null); rodar(() => apagarPost(post.id), "Publicação apagada"); } },
    ]);
  }

  async function enviarAvaliacao() {
    if (!avaliando || !p) return;
    if (avaliando.nota < 1) return Alert.alert("Nota", "Toque nas estrelas para dar uma nota.");
    const a = avaliando;
    setAvaliando(null);
    await rodar(() => avaliarNutricionista(p.id, a.nota, a.comentario), "Avaliação enviada");
  }

  if (!p) {
    return (
      <View style={styles.tela}>
        <FundoVivo />
        <TouchableOpacity onPress={() => navigation.goBack()} style={[styles.voltar, { position: "absolute", top: 56, left: 20 }]} accessibilityLabel="Voltar">
          <Feather name="arrow-left" size={20} color={colors.primary} />
        </TouchableOpacity>
        {erro ? <Text style={styles.erro}>{erro}</Text> : <ActivityIndicator color={colors.primary} style={{ marginTop: 160 }} />}
      </View>
    );
  }

  const meu = p.ehMeuPerfil;
  const lado = (width - 40 - 8) / 3;
  const maxDist = Math.max(1, ...p.distribuicao.map((d) => d.qtd));

  return (
    <View style={styles.tela}>
      <FundoVivo />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 50 + insets.bottom }}>
        <LinearGradient colors={colors.cabecalho} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.capa}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.voltarCapa} accessibilityLabel="Voltar">
            <Feather name="arrow-left" size={20} color="#fff" />
          </TouchableOpacity>
        </LinearGradient>

        <Animated.View style={{ opacity: entrada, transform: [{ translateY: entrada.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }] }}>
          <View style={styles.identidade}>
            <View style={styles.avatarAnel}>
              <AvatarNutri nome={p.nome} url={p.fotoUrl} tamanho={104} />
              {meu && (
                <TouchableOpacity style={styles.cameraBadge} onPress={trocarFoto} disabled={ocupado} accessibilityLabel="Trocar foto de perfil">
                  <Feather name="camera" size={15} color="#fff" />
                </TouchableOpacity>
              )}
            </View>
            <Text style={styles.nome}>{p.nome}</Text>
            <Text style={styles.crn}>{p.crn}</Text>
            {meu && !!p.fotoUrl && (
              <TouchableOpacity onPress={() => rodar(removerFotoPerfil, "Foto removida")} hitSlop={8}><Text style={styles.linkSuave}>Remover foto</Text></TouchableOpacity>
            )}
          </View>

          <View style={styles.numeros}>
            <View style={styles.numero}>
              <Text style={styles.numeroValor}>{p.nota != null ? p.nota.toLocaleString("pt-BR", { minimumFractionDigits: 1 }) : "—"}</Text>
              <Estrelas nota={p.nota ?? 0} tamanho={12} />
              <Text style={styles.numeroRotulo}>nota</Text>
            </View>
            <View style={styles.numero}>
              <Text style={styles.numeroValor}>{p.avaliacoes}</Text>
              <Text style={styles.numeroRotulo}>{p.avaliacoes === 1 ? "avaliação" : "avaliações"}</Text>
            </View>
            <View style={styles.numero}>
              <Text style={styles.numeroValor}>{p.atendidos}</Text>
              <Text style={styles.numeroRotulo}>{p.atendidos === 1 ? "pessoa atendida" : "pessoas atendidas"}</Text>
            </View>
          </View>

          <View style={styles.bloco}>
            <View style={styles.blocoTopo}>
              <Text style={styles.secao}>Sobre</Text>
              {meu && <TouchableOpacity onPress={() => setEditDesc(p.descricao ?? "")} hitSlop={8} accessibilityLabel="Editar descrição"><Feather name="edit-2" size={16} color={colors.primary} /></TouchableOpacity>}
            </View>
            {p.descricao ? <Text style={styles.texto}>{p.descricao}</Text> : (
              <Text style={styles.textoVazio}>{meu ? "Conte quem você é, sua forma de atender e suas especialidades. Toque no lápis para escrever." : "Este profissional ainda não escreveu uma apresentação."}</Text>
            )}
          </View>

          <View style={styles.bloco}>
            <View style={styles.blocoTopo}>
              <Text style={styles.secao}>Feed</Text>
              <Text style={styles.contagem}>{p.posts.length}/{MAX_POSTS}</Text>
            </View>
            {p.posts.length === 0 && !meu && <Text style={styles.textoVazio}>Nenhuma publicação ainda.</Text>}
            <View style={styles.grade}>
              {meu && p.posts.length < MAX_POSTS && (
                <TouchableOpacity style={[styles.tile, styles.tileNovo, { width: lado, height: lado * 1.25 }]} onPress={escolherParaFeed} disabled={ocupado} accessibilityLabel="Nova publicação">
                  <Feather name="plus" size={26} color={colors.primary} />
                  <Text style={styles.tileNovoTxt}>Foto ou vídeo{"\n"}até {MAX_VIDEO_SEG}s</Text>
                </TouchableOpacity>
              )}
              {p.posts.map((post, i) => (
                <TouchableOpacity key={post.id} activeOpacity={0.85} onPress={() => setVerPost(i)} style={[styles.tile, { width: lado, height: lado * 1.25 }]} accessibilityLabel={post.tipo === "video" ? "Abrir vídeo" : "Abrir foto"}>
                  {post.tipo === "foto" ? <Image source={{ uri: post.url }} style={StyleSheet.absoluteFill} /> : (
                    <LinearGradient colors={["#1d3b35", "#0c1f1b"]} style={[StyleSheet.absoluteFill, styles.centro]}>
                      <Feather name="play-circle" size={34} color="#fff" />
                    </LinearGradient>
                  )}
                  {post.tipo === "video" && <View style={styles.duracao}><Text style={styles.duracaoTxt}>{mmss(post.duracaoSeg ?? 0)}</Text></View>}
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={styles.bloco}>
            <Text style={styles.secao}>Avaliações</Text>
            {p.avaliacoes > 0 && (
              <View style={styles.distribuicao}>
                <View style={{ alignItems: "center", paddingRight: 14 }}>
                  <Text style={styles.notaGrande}>{p.nota?.toLocaleString("pt-BR", { minimumFractionDigits: 1 })}</Text>
                  <Estrelas nota={p.nota ?? 0} tamanho={14} />
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  {[...p.distribuicao].reverse().map((d) => (
                    <View key={d.estrelas} style={styles.linhaDist}>
                      <Text style={styles.distNum}>{d.estrelas}</Text>
                      <View style={styles.distTrilha}><View style={[styles.distBarra, { width: `${(d.qtd / maxDist) * 100}%` }]} /></View>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {!meu && p.podeAvaliar && (
              <TouchableOpacity style={styles.botao} onPress={() => setAvaliando({ nota: p.minhaAvaliacao?.nota ?? 0, comentario: p.minhaAvaliacao?.comentario ?? "" })} accessibilityRole="button">
                <Feather name="star" size={16} color={colors.textoSobreMarca} />
                <Text style={styles.botaoTxt}>{p.minhaAvaliacao ? "Editar minha avaliação" : "Avaliar este profissional"}</Text>
              </TouchableOpacity>
            )}
            {!meu && !p.podeAvaliar && <Text style={styles.nota}>Só quem já foi atendido por {p.nome.split(" ")[0]} pode avaliar.</Text>}
            {!meu && p.minhaAvaliacao && (
              <TouchableOpacity onPress={() => Alert.alert("Remover avaliação", "Sua nota e comentário serão apagados.", [{ text: "Voltar", style: "cancel" }, { text: "Remover", style: "destructive", onPress: () => rodar(() => removerAvaliacao(p.id), "Avaliação removida") }])} hitSlop={8}>
                <Text style={styles.linkSuave}>Remover minha avaliação</Text>
              </TouchableOpacity>
            )}

            {avals.map((a, i) => (
              <View key={i} style={[styles.aval, i > 0 && { borderTopWidth: 1, borderTopColor: colors.border }]}>
                <View style={styles.avalTopo}>
                  <Text style={styles.avalAutor}>{a.autor}</Text>
                  <Estrelas nota={a.nota} tamanho={12} />
                  <Text style={styles.avalData}>{dataBr(a.criadoEm)}</Text>
                </View>
                {!!a.comentario && <Text style={styles.texto}>{a.comentario}</Text>}
              </View>
            ))}
            {p.avaliacoes === 0 && <Text style={styles.textoVazio}>Ainda não há avaliações.</Text>}
            {!fimAvals && <TouchableOpacity onPress={maisAvaliacoes} style={{ alignSelf: "center", padding: 8 }}><Text style={styles.link}>Ver mais avaliações</Text></TouchableOpacity>}
          </View>
        </Animated.View>
      </ScrollView>

      {ocupado && <View style={styles.ocupado}><ActivityIndicator size="large" color="#fff" /></View>}

      {/* Visualizador do feed */}
      <Modal visible={verPost !== null} animationType="fade" onRequestClose={() => setVerPost(null)} statusBarTranslucent>
        <Visualizador posts={p.posts} inicio={verPost ?? 0} meu={meu} onFechar={() => setVerPost(null)} onApagar={apagar} largura={width} topo={insets.top} />
      </Modal>

      {/* Descrição */}
      <Modal visible={editDesc !== null} transparent animationType="slide" onRequestClose={() => setEditDesc(null)} statusBarTranslucent>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.fundoModal}>
          <TouchableOpacity style={{ flex: 1 }} activeOpacity={1} onPress={() => setEditDesc(null)} />
          <View style={[styles.folha, { paddingBottom: 16 + insets.bottom }]}>
            <Text style={styles.folhaTitulo}>Sobre você</Text>
            <TextInput style={styles.entrada} multiline maxLength={1000} value={editDesc ?? ""} onChangeText={setEditDesc} placeholder="Sua formação, especialidades, como é o atendimento…" placeholderTextColor={colors.textSecondary} textAlignVertical="top" />
            <Text style={styles.contagem}>{(editDesc ?? "").length}/1000</Text>
            <View style={styles.acoes}>
              <TouchableOpacity style={styles.botaoSec} onPress={() => setEditDesc(null)}><Text style={styles.botaoSecTxt}>Cancelar</Text></TouchableOpacity>
              <TouchableOpacity style={[styles.botao, { flex: 1 }]} onPress={() => { const d = editDesc ?? ""; setEditDesc(null); rodar(() => salvarDescricao(d), "Descrição salva"); }}><Text style={styles.botaoTxt}>Salvar</Text></TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Nova publicação */}
      <Modal visible={!!novo} transparent animationType="slide" onRequestClose={() => setNovo(null)} statusBarTranslucent>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.fundoModal}>
          <TouchableOpacity style={{ flex: 1 }} activeOpacity={1} onPress={() => setNovo(null)} />
          <View style={[styles.folha, { paddingBottom: 16 + insets.bottom }]}>
            <Text style={styles.folhaTitulo}>{novo?.midia.tipo === "video" ? "Novo vídeo" : "Nova foto"}</Text>
            {novo?.midia.tipo === "foto"
              ? <Image source={{ uri: novo.midia.uri }} style={styles.previa} resizeMode="cover" />
              : <View style={[styles.previa, styles.centro, { backgroundColor: "#0c1f1b" }]}><Feather name="film" size={34} color="#fff" /><Text style={{ color: "#fff", marginTop: 6 }}>Vídeo de {novo?.midia.duracaoSeg}s selecionado</Text></View>}
            <TextInput style={[styles.entrada, { height: 70 }]} multiline maxLength={300} value={novo?.legenda ?? ""} onChangeText={(t) => novo && setNovo({ ...novo, legenda: t })} placeholder="Legenda (opcional)" placeholderTextColor={colors.textSecondary} textAlignVertical="top" />
            <View style={styles.acoes}>
              <TouchableOpacity style={styles.botaoSec} onPress={() => setNovo(null)}><Text style={styles.botaoSecTxt}>Cancelar</Text></TouchableOpacity>
              <TouchableOpacity style={[styles.botao, { flex: 1 }]} onPress={publicar}><Text style={styles.botaoTxt}>Publicar</Text></TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Avaliar */}
      <Modal visible={!!avaliando} transparent animationType="slide" onRequestClose={() => setAvaliando(null)} statusBarTranslucent>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.fundoModal}>
          <TouchableOpacity style={{ flex: 1 }} activeOpacity={1} onPress={() => setAvaliando(null)} />
          <View style={[styles.folha, { paddingBottom: 16 + insets.bottom }]}>
            <Text style={styles.folhaTitulo}>Como foi o atendimento?</Text>
            <View style={{ alignItems: "center", paddingVertical: 10 }}>
              <Estrelas nota={avaliando?.nota ?? 0} tamanho={38} onMudar={(n) => avaliando && setAvaliando({ ...avaliando, nota: n })} />
            </View>
            <TextInput style={[styles.entrada, { height: 100 }]} multiline maxLength={500} value={avaliando?.comentario ?? ""} onChangeText={(t) => avaliando && setAvaliando({ ...avaliando, comentario: t })} placeholder="Comentário (opcional)" placeholderTextColor={colors.textSecondary} textAlignVertical="top" />
            <View style={styles.acoes}>
              <TouchableOpacity style={styles.botaoSec} onPress={() => setAvaliando(null)}><Text style={styles.botaoSecTxt}>Cancelar</Text></TouchableOpacity>
              <TouchableOpacity style={[styles.botao, { flex: 1 }]} onPress={enviarAvaliacao}><Text style={styles.botaoTxt}>Enviar</Text></TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

/** Vídeo que toca em loop só enquanto está na tela. */
function VideoItem({ url, ativo, largura }: { url: string; ativo: boolean; largura: number }) {
  if (!ExpoVideo) {
    return (
      <View style={{ width: largura, alignItems: "center", paddingHorizontal: 40, gap: 10 }}>
        <Feather name="film" size={36} color="#fff" />
        <Text style={{ color: "#fff", textAlign: "center", lineHeight: 20 }}>Para ver vídeos, atualize o app para a versão mais recente.</Text>
      </View>
    );
  }
  return <VideoReprodutor url={url} ativo={ativo} largura={largura} />;
}

function VideoReprodutor({ url, ativo, largura }: { url: string; ativo: boolean; largura: number }) {
  const { useVideoPlayer, VideoView } = ExpoVideo!;
  const player = useVideoPlayer(url, (pl) => { pl.loop = true; });
  useEffect(() => { if (ativo) player.play(); else player.pause(); }, [ativo, player]);
  return <VideoView player={player} style={{ width: largura, height: "100%" }} contentFit="contain" nativeControls />;
}

function Visualizador({ posts, inicio, meu, onFechar, onApagar, largura, topo }: { posts: PostNutri[]; inicio: number; meu: boolean; onFechar: () => void; onApagar: (p: PostNutri) => void; largura: number; topo: number }) {
  const [atual, setAtual] = useState(inicio);
  const lista = useRef<FlatList>(null);
  useEffect(() => { setAtual(inicio); }, [inicio]);
  const post = posts[atual];
  return (
    <View style={{ flex: 1, backgroundColor: "#000" }}>
      <FlatList
        ref={lista}
        data={posts}
        horizontal pagingEnabled showsHorizontalScrollIndicator={false}
        keyExtractor={(x) => x.id}
        initialScrollIndex={inicio}
        getItemLayout={(_, i) => ({ length: largura, offset: largura * i, index: i })}
        onMomentumScrollEnd={(e) => setAtual(Math.round(e.nativeEvent.contentOffset.x / largura))}
        renderItem={({ item, index }) => (
          <View style={{ width: largura, height: "100%", justifyContent: "center" }}>
            {item.tipo === "foto"
              ? <Image source={{ uri: item.url }} style={{ width: largura, height: "100%" }} resizeMode="contain" />
              : <VideoItem url={item.url} ativo={index === atual} largura={largura} />}
          </View>
        )}
      />
      <View style={[{ position: "absolute", top: topo + 10, left: 16, right: 16, flexDirection: "row", justifyContent: "space-between" }]}>
        <TouchableOpacity onPress={onFechar} style={vs.botao} accessibilityLabel="Fechar"><Feather name="x" size={22} color="#fff" /></TouchableOpacity>
        {meu && post && <TouchableOpacity onPress={() => onApagar(post)} style={vs.botao} accessibilityLabel="Apagar publicação"><Feather name="trash-2" size={20} color="#fff" /></TouchableOpacity>}
      </View>
      {!!post?.legenda && (
        <LinearGradient colors={["transparent", "rgba(0,0,0,0.75)"]} style={vs.legenda} pointerEvents="none">
          <Text style={{ color: "#fff", fontSize: 14, lineHeight: 20 }}>{post.legenda}</Text>
        </LinearGradient>
      )}
      <Text style={vs.pos}>{atual + 1}/{posts.length}</Text>
    </View>
  );
}

const vs = StyleSheet.create({
  botao: { width: 42, height: 42, borderRadius: 21, backgroundColor: "rgba(0,0,0,0.5)", alignItems: "center", justifyContent: "center" },
  legenda: { position: "absolute", left: 0, right: 0, bottom: 0, padding: 20, paddingBottom: 50 },
  pos: { position: "absolute", bottom: 18, alignSelf: "center", color: "rgba(255,255,255,0.7)", fontSize: 12 },
});

const criarStyles = (c: Cores) => StyleSheet.create({
  tela: { flex: 1, backgroundColor: c.background },
  voltar: { width: 36, height: 36, borderRadius: 18, ...vidro(c), alignItems: "center", justifyContent: "center" },
  erro: { textAlign: "center", color: c.textSecondary, marginTop: 160, paddingHorizontal: 30 },
  capa: { height: 150 },
  voltarCapa: { position: "absolute", top: 54, left: 20, width: 38, height: 38, borderRadius: 19, backgroundColor: "rgba(0,0,0,0.25)", alignItems: "center", justifyContent: "center" },
  identidade: { alignItems: "center", marginTop: -54, gap: 3 },
  avatarAnel: { padding: 4, borderRadius: 60, backgroundColor: c.background },
  cameraBadge: { position: "absolute", right: 2, bottom: 4, width: 34, height: 34, borderRadius: 17, backgroundColor: c.botao, borderWidth: 3, borderColor: c.background, alignItems: "center", justifyContent: "center" },
  nome: { fontSize: 22, fontWeight: "800", color: c.textPrimary, marginTop: 6, textAlign: "center", paddingHorizontal: 24 },
  crn: { fontSize: 12.5, color: c.textSecondary },
  linkSuave: { fontSize: 12, color: c.textSecondary, textDecorationLine: "underline", marginTop: 4 },
  link: { fontSize: 12.5, color: c.primary, fontWeight: "700" },
  numeros: { flexDirection: "row", gap: 10, paddingHorizontal: 20, marginTop: 18 },
  numero: { flex: 1, ...vidro(c), borderRadius: 20, paddingVertical: 12, alignItems: "center", gap: 3 },
  numeroValor: { fontSize: 22, fontWeight: "800", color: c.textPrimary },
  numeroRotulo: { fontSize: 11, color: c.textSecondary, textAlign: "center" },
  bloco: { ...vidro(c), borderRadius: 24, padding: 16, marginHorizontal: 20, marginTop: 14, gap: 10 },
  blocoTopo: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  secao: { fontSize: 17, fontWeight: "800", color: c.textPrimary },
  contagem: { fontSize: 12, color: c.textSecondary, fontWeight: "600" },
  texto: { fontSize: 14, lineHeight: 21, color: c.textPrimary },
  textoVazio: { fontSize: 13, lineHeight: 19, color: c.textSecondary },
  nota: { fontSize: 12, color: c.textSecondary, textAlign: "center" },
  grade: { flexDirection: "row", flexWrap: "wrap", gap: 4 },
  tile: { borderRadius: 14, overflow: "hidden", backgroundColor: c.fundoSuave },
  tileNovo: { alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderStyle: "dashed", borderColor: c.primaryLight, gap: 4 },
  tileNovoTxt: { fontSize: 10.5, color: c.textSecondary, textAlign: "center" },
  centro: { alignItems: "center", justifyContent: "center" },
  duracao: { position: "absolute", right: 6, bottom: 6, backgroundColor: "rgba(0,0,0,0.6)", borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2 },
  duracaoTxt: { color: "#fff", fontSize: 10.5, fontWeight: "700" },
  distribuicao: { flexDirection: "row", alignItems: "center" },
  notaGrande: { fontSize: 40, fontWeight: "800", color: c.textPrimary },
  linhaDist: { flexDirection: "row", alignItems: "center", gap: 8 },
  distNum: { width: 10, fontSize: 11, color: c.textSecondary },
  distTrilha: { flex: 1, height: 7, borderRadius: 4, backgroundColor: c.trilha, overflow: "hidden" },
  distBarra: { height: 7, borderRadius: 4, backgroundColor: "#F5A623" },
  aval: { paddingVertical: 10, gap: 5 },
  avalTopo: { flexDirection: "row", alignItems: "center", gap: 8 },
  avalAutor: { fontSize: 13.5, fontWeight: "800", color: c.textPrimary },
  avalData: { fontSize: 11, color: c.textSecondary, marginLeft: "auto" },
  botao: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, height: 46, borderRadius: 16, backgroundColor: c.botao },
  botaoTxt: { fontSize: 14, fontWeight: "800", color: c.textoSobreMarca },
  botaoSec: { paddingHorizontal: 18, height: 46, borderRadius: 16, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: c.border },
  botaoSecTxt: { fontSize: 14, fontWeight: "700", color: c.textSecondary },
  ocupado: { ...StyleSheet.absoluteFill as object, backgroundColor: "rgba(0,0,0,0.35)", alignItems: "center", justifyContent: "center" },
  fundoModal: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" },
  folha: { backgroundColor: c.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20, gap: 10 },
  folhaTitulo: { fontSize: 18, fontWeight: "800", color: c.textPrimary },
  entrada: { minHeight: 120, borderWidth: 1, borderColor: c.border, borderRadius: 16, padding: 12, color: c.textPrimary, fontSize: 14, backgroundColor: c.background },
  previa: { width: "100%", height: 190, borderRadius: 16 },
  acoes: { flexDirection: "row", gap: 10, marginTop: 4 },
});
