import { LinearGradient } from "expo-linear-gradient";
import FundoVivo from "../components/FundoVivo";
import { vidro } from "../theme/colors";
import { useCores } from "../theme/tema";
import type { Cores } from "../theme/colors";
import React, { useEffect, useMemo, useState } from "react";
import { useFeedback } from "../components/Feedback";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Modal, Image, ActivityIndicator,
  Alert, Dimensions, KeyboardAvoidingView, Platform, Keyboard, TouchableWithoutFeedback,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";

import BarraTeclado, { ID_BARRA_TECLADO } from "../components/BarraTeclado";
import { ALIMENTOS, CATEGORIAS, Alimento, Categoria, alimentoDoItem, nutrientes, normalizar, palavrasDaBusca } from "../data/alimentos";
import { buscarNoServidor } from "../utils/catalogoServidor";
import { filtrarAlimentos } from "../utils/buscaAlimentos";
import { adicionarPersonalizado, carregarPersonalizados, ocultarPersonalizado } from "../utils/alimentosPersonalizados";
import { carregarDia, salvarRefeicao, totaisDoRegistro, ItemPrato, EstimativaSalva } from "../utils/refeicoes";
import { interpretarNumero, lerNumero } from "../utils/numeros";
import { analisarPrato, AlimentoReconhecido, descreverFalhaDeRede, getProfile } from "../services/api";
import { calcularMetas, PerfilApi } from "../utils/nutricao";
import { avaliarRefeicao } from "../utils/avaliacao";
import ConfirmarReconhecimento from "../components/ConfirmarReconhecimento";
import PratoVisual from "../components/PratoVisual";
import { descreverQuantidade, opcoesDeQuantidade, passoDeQuantidade } from "../utils/medidas";
import { carregarCombos, carregarHabitos, Combo, Habitos, quandoFoi, removerCombo, salvarCombo } from "../utils/habitos";
import { emojiDoAlimento, ehBebida } from "../utils/emojiAlimento";
import { totais } from "../utils/refeicoes";

const REGRA_GRAMAS = { artigoRotulo: "A quantidade", min: 1, max: 2000, unidade: "g", casas: 0 };

// Cada refeição abre nas categorias que fazem sentido para ela; as demais vêm depois.
const ORDEM_CATEGORIAS: Record<string, Categoria[]> = {
  cafe: ["paes", "frutas", "laticinios", "proteinas", "bebidas", "carboidratos"],
  "lanche-manha": ["frutas", "paes", "laticinios", "doces", "bebidas"],
  almoco: ["carboidratos", "proteinas", "vegetais", "pratos", "frutas"],
  "lanche-tarde": ["frutas", "paes", "laticinios", "doces", "bebidas"],
  jantar: ["proteinas", "vegetais", "carboidratos", "pratos", "laticinios"],
  ceia: ["laticinios", "frutas", "paes", "bebidas", "doces"],
};

const avaliacaoDe = (colors: Cores) => ({
  dentro: { fundo: colors.sucessoFundo, texto: colors.sucessoTexto, icone: "check-circle" as const },
  acima: { fundo: colors.erroFundo, texto: colors.erroTexto, icone: "alert-triangle" as const },
  abaixo: { fundo: colors.avisoFundo, texto: colors.avisoTexto, icone: "alert-circle" as const },
});

export default function RefeicaoScreen({ navigation, route }: any) {
  const colors = useCores();
  const styles = useMemo(() => criarStyles(colors), [colors]);
  const feedback = useFeedback();
  const insets = useSafeAreaInsets();
  // No iPhone o teclado cobre o rodapé fixo (botão "Salvar refeição") e nada o
  // empurra para cima — a pessoa ficava presa. Medimos o teclado e subimos o
  // rodapé junto. No Android o sistema já redimensiona a tela.
  const [alturaTeclado, setAlturaTeclado] = useState(0);
  useEffect(() => {
    if (Platform.OS !== "ios") return;
    const mostrar = Keyboard.addListener("keyboardWillChangeFrame", (e) => {
      const topo = e.endCoordinates.screenY;
      setAlturaTeclado(Math.max(0, Dimensions.get("window").height - topo));
    });
    const esconder = Keyboard.addListener("keyboardWillHide", () => setAlturaTeclado(0));
    return () => {
      mostrar.remove();
      esconder.remove();
    };
  }, []);
  const tecladoAberto = alturaTeclado > 0;
  const { chave, nome, icone, fracaoDaMeta, itensIniciais, abrirCamera } = route.params as {
    chave: string; nome: string; icone: keyof typeof Feather.glyphMap; fracaoDaMeta: number;
    /** Prato já montado (o plano da nutricionista) para a pessoa só ajustar e salvar. */
    itensIniciais?: ItemPrato[];
    /** Abre a câmera assim que a tela aparece (vindo de "Fotografar o prato" no plano). */
    abrirCamera?: boolean;
  };

  const [itens, setItens] = useState<ItemPrato[]>([]);
  const [fotoUri, setFotoUri] = useState<string | undefined>();
  const [estimativa, setEstimativa] = useState<EstimativaSalva | undefined>(); // só registros antigos
  const [jaRegistrada, setJaRegistrada] = useState(false);
  const [idsDaFoto, setIdsDaFoto] = useState<string[]>([]); // alimentos que vieram do reconhecimento
  const [perfil, setPerfil] = useState<PerfilApi | null>(null);
  const [kcalOutras, setKcalOutras] = useState(0);
  const [analisando, setAnalisando] = useState(false);
  const [erroAnalise, setErroAnalise] = useState("");
  // O que a IA reconheceu, aguardando a pessoa conferir ("Está certo" / "Editar") antes de entrar no prato.
  const [reconhecidos, setReconhecidos] = useState<{ lista: AlimentoReconhecido[]; confianca: "baixa" | "media" | "alta" } | null>(null);
  const [categoria, setCategoria] = useState<Categoria | "meus">(ORDEM_CATEGORIAS[chave]?.[0] ?? "carboidratos");
  // Alimentos que a pessoa criou (não estão no catálogo).
  const [meus, setMeus] = useState<Alimento[]>([]);
  const [criando, setCriando] = useState(false);
  const [novoNome, setNovoNome] = useState("");
  const [novaCategoria, setNovaCategoria] = useState<Categoria>("pratos");
  const [novoModo, setNovoModo] = useState<"100g" | "porcao">("100g");
  const [novoPeso, setNovoPeso] = useState("");
  const [novoKcal, setNovoKcal] = useState("");
  const [novoProt, setNovoProt] = useState("");
  const [novoCarbo, setNovoCarbo] = useState("");
  const [novoGord, setNovoGord] = useState("");
  const [erroNovo, setErroNovo] = useState("");
  const [busca, setBusca] = useState("");
  // Resultado da busca no servidor: ids na ordem de relevância. `versao` força a lista a
  // reler o catálogo depois que os alimentos novos foram aplicados.
  const [ordemServidor, setOrdemServidor] = useState<string[] | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [versao, setVersao] = useState(0);
  const [editando, setEditando] = useState<Alimento | null>(null);
  const [gramasTexto, setGramasTexto] = useState("");
  const [erroGramas, setErroGramas] = useState("");
  // Atalhos: o que a pessoa costuma comer nesta refeição e os pratos que ela salvou.
  const [habitos, setHabitos] = useState<Habitos>({ frequentes: [], ultimo: null });
  const [combos, setCombos] = useState<Combo[]>([]);
  const [salvandoCombo, setSalvandoCombo] = useState(false);
  const [nomeCombo, setNomeCombo] = useState("");

  useEffect(() => {
    getProfile().then(setPerfil).catch(() => {}); // sem perfil, usa metas padrão
    carregarPersonalizados().then(setMeus);
    carregarCombos().then(setCombos);
  }, []);

  useEffect(() => {
    carregarHabitos(chave).then(setHabitos);
  }, [chave]);

  useEffect(() => {
    carregarDia().then((dia) => {
      setKcalOutras(
        Object.entries(dia)
          .filter(([k]) => k !== chave)
          .reduce((soma, [, reg]) => soma + totaisDoRegistro(reg).kcal, 0),
      );
      if (dia[chave]) {
        setJaRegistrada(true);
        setItens(dia[chave].itens);
        setFotoUri(dia[chave].fotoUri);
        setEstimativa(dia[chave].estimativa);
      } else if (itensIniciais?.length) {
        setItens(itensIniciais);
      } else if (abrirCamera) {
        // Espera a tela terminar de entrar para a câmera não abrir "por cima" da animação.
        setTimeout(tirarFoto, 450);
      }
    });
  }, [chave]); // eslint-disable-line react-hooks/exhaustive-deps

  // Busca no servidor com atraso (espera a pessoa parar de digitar). O servidor tem milhares
  // de alimentos e produtos de mercado; o catálogo do app é só o ponto de partida.
  useEffect(() => {
    const termo = busca.trim();
    if (termo.length < 2) {
      setOrdemServidor(null);
      setBuscando(false);
      return;
    }
    setBuscando(true);
    let cancelado = false;
    const t = setTimeout(async () => {
      const ids = await buscarNoServidor(termo);
      if (cancelado) return;
      setOrdemServidor(ids);
      setVersao((v) => v + 1);
      setBuscando(false);
    }, 400);
    return () => {
      cancelado = true;
      clearTimeout(t);
    };
  }, [busca]);

  const meusVisiveis = useMemo(() => meus.filter((x) => !x.oculto), [meus]);
  const { lista, truncada } = useMemo(() => {
    const todos = [...ALIMENTOS, ...meusVisiveis];
    let achados: Alimento[];
    if (palavrasDaBusca(busca).length > 0) {
      achados = filtrarAlimentos(todos, busca, ordemServidor);
    } else if (categoria === "meus") achados = meusVisiveis;
    else achados = todos.filter((x) => x.categoria === categoria);
    // Limite para não pesar a tela numa busca muito aberta (ex.: "a").
    return { lista: achados.slice(0, 60), truncada: achados.length > 60 };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busca, categoria, meusVisiveis, ordemServidor, versao]);

  const categoriasOrdenadas = useMemo(() => {
    const preferidas = ORDEM_CATEGORIAS[chave] ?? [];
    return [...CATEGORIAS].sort((a, b) => {
      const ia = preferidas.indexOf(a.chave), ib = preferidas.indexOf(b.chave);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
  }, [chave]);

  const total = totaisDoRegistro({ itens, estimativa });
  const usandoEstimativa = itens.length === 0 && !!estimativa;
  const avaliacao = avaliarRefeicao({
    kcal: total.kcal,
    proteina: total.proteina,
    metas: calcularMetas(perfil),
    fracaoDaMeta,
    objetivo: perfil?.objetivo,
    kcalOutrasRefeicoes: kcalOutras,
    estimativa: usandoEstimativa,
  });
  const cor = avaliacao ? avaliacaoDe(colors)[avaliacao.status] : null;
  const gramasDe = (id: string) => itens.find((i) => i.alimentoId === id)?.gramas;

  async function tirarFoto() {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Câmera bloqueada", "Permita o uso da câmera nas configurações do celular para fotografar o prato.");
      return;
    }
    const r = await ImagePicker.launchCameraAsync({ quality: 0.6 });
    if (!r.canceled) novaFoto(r.assets[0].uri);
  }

  function novaFoto(uri: string) {
    setFotoUri(uri);
    setEstimativa(undefined);
    analisar(uri);
  }

  function removerFoto() {
    setFotoUri(undefined);
    setEstimativa(undefined);
    setErroAnalise("");
    // O que foi reconhecido nesta foto sai do prato junto com ela.
    setItens((atual) => atual.filter((i) => !idsDaFoto.includes(i.alimentoId) && !i.alimentoId.startsWith("foto-")));
    setIdsDaFoto([]);
  }

  async function analisar(uri: string) {
    setAnalisando(true);
    setErroAnalise("");
    try {
      const r = await analisarPrato(uri, chave);
      // Antes de entrar no prato, a pessoa confere o que a IA viu. Se a IA não reconheceu nada,
      // a mesma tela avisa e pede para a pessoa dizer qual é o alimento.
      setReconhecidos({ lista: r.eh_comida ? r.alimentos : [], confianca: r.eh_comida ? r.confianca : "baixa" });
    } catch (e: any) {
      const status = e?.response?.status;
      setErroAnalise(
        status === 429
          ? "Muitas análises seguidas. Aguarde um pouco ou marque os alimentos abaixo."
          : e?.response?.data?.error ??
              (descreverFalhaDeRede(e) ? "Sem conexão com o servidor. Marque os alimentos abaixo." : "Não foi possível analisar a foto agora."),
      );
    } finally {
      setAnalisando(false);
    }
  }

  /** Junta o que foi confirmado ao prato: uma foto nova substitui o que a anterior havia reconhecido (e o prato do plano, se não foi mexido). */
  function mesclar(atual: ItemPrato[], novos: ItemPrato[]): ItemPrato[] {
    const chaves = (l: ItemPrato[]) => JSON.stringify(l.map((i) => [i.alimentoId, i.gramas]));
    const base =
      itensIniciais?.length && chaves(atual) === chaves(itensIniciais)
        ? []
        : atual.filter((i) => !idsDaFoto.includes(i.alimentoId) && !i.alimentoId.startsWith("foto-"));
    const jaTem = new Set(base.map((i) => i.alimentoId));
    return [...base, ...novos.filter((n) => !jaTem.has(n.alimentoId))];
  }

  function adicionarConfirmados(novos: ItemPrato[]) {
    setEstimativa(undefined);
    setIdsDaFoto(novos.map((n) => n.alimentoId));
    setItens((atual) => mesclar(atual, novos));
    setReconhecidos(null);
  }

  async function salvarConfirmados(novos: ItemPrato[]) {
    const proximos = mesclar(itens, novos);
    setReconhecidos(null);
    await salvarRefeicao(chave, { itens: proximos, fotoUri, registradoEm: new Date().toISOString() });
    const kcal = Math.round(totaisDoRegistro({ itens: proximos }).kcal);
    feedback.sucesso(`${nome} salvo!`, `${kcal} kcal registradas`, { atraso: 450 });
    navigation.goBack();
  }

  async function escolherDaGaleria() {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.6 });
    if (!r.canceled) novaFoto(r.assets[0].uri);
  }

  /** Põe no prato com a quantidade dada (a porção comum, por padrão), sem abrir nada. */
  function adicionarRapido(al: Alimento, gramas: number = al.porcaoPadrao) {
    setItens((atual) =>
      atual.some((i) => i.alimentoId === al.id)
        ? atual
        : [...atual, { alimentoId: al.id, gramas: Math.max(1, Math.round(gramas)), ...(al.personalizado ? { personalizado: al } : {}) }],
    );
  }

  /** Junta vários itens ao prato, sem repetir o que já está nele. */
  function juntarAoPrato(novos: ItemPrato[]) {
    setEstimativa(undefined);
    setItens((atual) => {
      const tem = new Set(atual.map((i) => i.alimentoId));
      return [...atual, ...novos.filter((n) => !tem.has(n.alimentoId) && alimentoDoItem(n))];
    });
  }

  async function guardarCombo() {
    const nomeFinal = nomeCombo.trim();
    if (nomeFinal.length < 2) return;
    setCombos(await salvarCombo(nomeFinal, itens));
    setSalvandoCombo(false);
    setNomeCombo("");
    feedback.sucesso("Refeição salva!", `"${nomeFinal}" agora é um atalho`, { atraso: 200 });
  }

  function apagarCombo(c: Combo) {
    Alert.alert(`Remover "${c.nome}"?`, "O atalho some; as refeições que você já registrou continuam valendo.", [
      { text: "Cancelar", style: "cancel" },
      { text: "Remover", style: "destructive", onPress: async () => setCombos(await removerCombo(c.id)) },
    ]);
  }

  function abrirGramas(al: Alimento) {
    setEditando(al);
    setGramasTexto(String(gramasDe(al.id) ?? al.porcaoPadrao));
    setErroGramas("");
  }

  function ajustar(delta: number) {
    const atual = Number(gramasTexto.replace(",", ".")) || 0;
    setGramasTexto(String(Math.max(0, Math.round(atual + delta))));
    setErroGramas("");
  }

  function abrirCriar(nomeInicial = "") {
    setNovoNome(nomeInicial.trim());
    setNovaCategoria("pratos");
    setNovoModo("100g");
    setNovoPeso("");
    setNovoKcal("");
    setNovoProt("");
    setNovoCarbo("");
    setNovoGord("");
    setErroNovo("");
    setCriando(true);
  }

  async function salvarNovoAlimento() {
    const nome = novoNome.trim();
    if (nome.length < 2) return setErroNovo("Dê um nome ao alimento.");
    if (meus.some((x) => !x.oculto && normalizar(x.nome) === normalizar(nome))) {
      return setErroNovo("Você já criou um alimento com esse nome.");
    }

    // Campo vazio vale 0; número inválido é erro (não adivinhamos o que a pessoa quis).
    const ler = (t: string) => (t.trim() === "" ? 0 : lerNumero(t));
    const kcalDig = ler(novoKcal), p = ler(novoProt), c = ler(novoCarbo), g = ler(novoGord);
    if (kcalDig === null || p === null || c === null || g === null) {
      return setErroNovo("Use só números nos valores. Pode usar vírgula, como em 12,5.");
    }
    if (kcalDig === 0 && p === 0 && c === 0 && g === 0) {
      return setErroNovo("Informe ao menos as calorias ou algum nutriente.");
    }

    // Tudo é guardado por 100 g, como no catálogo. No modo "por porção", convertemos.
    let fator = 1;
    let porcao = 100;
    if (novoModo === "porcao") {
      const peso = lerNumero(novoPeso);
      if (peso === null || peso < 1 || peso > 2000) return setErroNovo("Informe o peso da porção em gramas (1 a 2000).");
      fator = 100 / peso;
      porcao = Math.round(peso);
    }
    const proteina = +(p * fator).toFixed(1);
    const carbo = +(c * fator).toFixed(1);
    const gordura = +(g * fator).toFixed(1);
    // Sem calorias informadas, calcula pelos macros (4 kcal/g de proteína e carboidrato, 9 de gordura).
    const kcal = Math.round(kcalDig > 0 ? kcalDig * fator : 4 * proteina + 4 * carbo + 9 * gordura);

    if (proteina > 100 || carbo > 100 || gordura > 100 || proteina + carbo + gordura > 100.5 || kcal > 900) {
      return setErroNovo(
        novoModo === "100g"
          ? "Esses valores passam do possível para 100 g de alimento. Confira se não são de uma porção inteira."
          : "Esses valores passam do possível para o peso informado. Confira o peso da porção.",
      );
    }

    const novo: Alimento = {
      id: `custom-${Date.now()}`,
      nome,
      categoria: novaCategoria,
      porcaoPadrao: porcao,
      kcal, proteina, carbo, gordura,
      personalizado: true,
    };
    setMeus(await adicionarPersonalizado(novo));
    setCriando(false);
    Keyboard.dismiss();
    setBusca("");
    // No iOS, abrir um Modal enquanto outro ainda fecha pode falhar em silêncio.
    setTimeout(() => abrirGramas(novo), 400);
  }

  function removerPersonalizado(al: Alimento) {
    Alert.alert(
      `Remover "${al.nome}"?`,
      "Ele some da sua lista. Refeições que você já registrou com ele continuam valendo.",
      [
        { text: "Cancelar", style: "cancel" },
        { text: "Remover", style: "destructive", onPress: async () => setMeus(await ocultarPersonalizado(al.id)) },
      ],
    );
  }

  function confirmarGramas() {
    if (!editando) return;
    const r = interpretarNumero(gramasTexto, REGRA_GRAMAS);
    if ("erro" in r) {
      setErroGramas(r.erro);
      return;
    }
    const id = editando.id;
    setItens((atual) =>
      atual.some((i) => i.alimentoId === id)
        ? atual.map((i) => (i.alimentoId === id ? { ...i, gramas: r.valor } : i))
        : [...atual, { alimentoId: id, gramas: r.valor, ...(editando.personalizado ? { personalizado: editando } : {}) }],
    );
    setEditando(null);
  }

  function removerEditando() {
    if (editando) setItens((atual) => atual.filter((i) => i.alimentoId !== editando.id));
    setEditando(null);
  }

  function apagarRegistro() {
    Alert.alert("Apagar registro", `Apagar o registro de ${nome.toLowerCase()}? As outras refeições voltam ao valor original.`, [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Apagar",
        style: "destructive",
        onPress: async () => {
          await salvarRefeicao(chave, null);
          navigation.goBack();
        },
      },
    ]);
  }

  async function salvar() {
    if (itens.length === 0 && !estimativa) {
      Alert.alert("Nada registrado", "Tire uma foto do prato ou marque o que comeu.");
      return;
    }
    await salvarRefeicao(chave, { itens, fotoUri, estimativa, registradoEm: new Date().toISOString() });
    feedback.sucesso(`${nome} salvo!`, `${Math.round(total.kcal)} kcal registradas`, { atraso: 450 });
    navigation.goBack();
  }

  const opcoes = editando ? opcoesDeQuantidade(editando) : [];
  const passo = editando ? passoDeQuantidade(editando) : 10;
  const gramasAtuais = Number(gramasTexto.replace(",", ".")) || 0;
  const previa = editando ? nutrientes(editando, Number(gramasTexto.replace(",", ".")) || 0) : null;

  return (
    <View style={styles.screen}>
      <FundoVivo />
      <ConfirmarReconhecimento
        visivel={reconhecidos !== null}
        fotoUri={fotoUri}
        reconhecidos={reconhecidos?.lista ?? []}
        confianca={reconhecidos?.confianca ?? "media"}
        meus={meusVisiveis}
        aoSalvar={salvarConfirmados}
        aoAdicionar={adicionarConfirmados}
        aoCancelar={() => setReconhecidos(null)}
      />
      <View style={styles.topo}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.voltar} accessibilityLabel="Voltar">
          <Feather name="arrow-left" size={20} color={colors.primary} />
        </TouchableOpacity>
        <View style={styles.topoIcone}>
          <Feather name={icone} size={16} color={colors.primary} />
        </View>
        <Text style={styles.titulo}>{nome}</Text>
      </View>

      <PratoVisual
        itens={itens.flatMap((it) => {
          const al = alimentoDoItem(it);
          return al ? [{ id: it.alimentoId, nome: al.nome, emoji: emojiDoAlimento(al), bebida: ehBebida(al) }] : [];
        })}
        aoToque={(id) => {
          const al = itens.map((i) => alimentoDoItem(i)).find((a) => a?.id === id);
          if (al) abrirGramas(al);
        }}
      />

      <ScrollView contentContainerStyle={[styles.conteudo, { paddingBottom: 120 + (tecladoAberto ? alturaTeclado : insets.bottom) }]} keyboardShouldPersistTaps="handled" keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"} showsVerticalScrollIndicator={false}>
        {/* Foto do prato */}
        {fotoUri ? (
          <View style={styles.fotoCard}>
            <Image source={{ uri: fotoUri }} style={styles.fotoImg} />
            <TouchableOpacity style={styles.fotoTrocar} onPress={removerFoto}>
              <Feather name="x" size={16} color="#fff" />
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity style={styles.ctaSombra} activeOpacity={0.85} onPress={tirarFoto}>
            <LinearGradient colors={colors.acao} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.cta}>
            <View style={styles.ctaIcone}>
              <Feather name="camera" size={22} color={colors.textoSobreMarca} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.ctaTitulo}>Fotografar o prato</Text>
              <Text style={styles.ctaSub}>Registre a refeição com uma foto</Text>
            </View>
            </LinearGradient>
          </TouchableOpacity>
        )}
        <TouchableOpacity onPress={escolherDaGaleria} style={styles.galeria}>
          <Feather name="image" size={14} color={colors.primary} />
          <Text style={styles.galeriaTxt}>Escolher da galeria</Text>
        </TouchableOpacity>
        {analisando && (
          <View style={styles.analise}>
            <ActivityIndicator color={colors.primary} />
            <Text style={styles.analiseTxt}>Analisando o prato…</Text>
          </View>
        )}
        {erroAnalise !== "" && !analisando && (
          <View style={styles.analiseErro}>
            <Text style={styles.analiseErroTxt}>{erroAnalise}</Text>
            {fotoUri && (
              <TouchableOpacity onPress={() => analisar(fotoUri)}>
                <Text style={styles.tentar}>Tentar de novo</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
        {idsDaFoto.length > 0 && !analisando && (
          <View style={styles.estimativa}>
            <Text style={styles.estimativaTitulo}>Reconhecido pela foto</Text>
            <Text style={styles.estimativaLista}>
              {idsDaFoto.length} {idsDaFoto.length === 1 ? "alimento" : "alimentos"} no seu prato, calculados em 100 g cada.
              Toque em um deles para informar quanto você realmente comeu.
            </Text>
            <View style={styles.avisoBox}>
              <Feather name="alert-circle" size={14} color={colors.avisoTexto} />
              <Text style={styles.avisoBoxTxt}>
                Reconhecimento feito por IA, com valores aproximados. Confira se os alimentos estão certos.
              </Text>
            </View>
          </View>
        )}
        {estimativa && itens.length === 0 && !analisando && (
          <View style={styles.estimativa}>
            <Text style={styles.estimativaTitulo}>Estimativa pela foto (registro antigo)</Text>
            <Text style={styles.estimativaKcal}>≈ {Math.round(estimativa.kcal)} kcal</Text>
            <Text style={styles.estimativaMacros}>
              Proteína ≈ {Math.round(estimativa.proteina)} g · Carboidratos ≈ {Math.round(estimativa.carbo)} g · Gordura ≈ {Math.round(estimativa.gordura)} g
            </Text>
          </View>
        )}
        {fotoUri && idsDaFoto.length === 0 && !estimativa && !analisando && erroAnalise === "" && (
          <Text style={styles.aviso}>Foto anexada.</Text>
        )}

        {avaliacao && cor && !analisando && (
          <View style={[styles.avaliacao, { backgroundColor: cor.fundo }]}>
            <View style={styles.avaliacaoTopo}>
              <Feather name={cor.icone} size={18} color={cor.texto} />
              <Text style={[styles.avaliacaoTitulo, { color: cor.texto }]}>{avaliacao.titulo}</Text>
            </View>
            <Text style={[styles.avaliacaoTxt, { color: cor.texto }]}>{avaliacao.detalhe}</Text>
            <Text style={[styles.avaliacaoDia, { color: cor.texto }]}>{avaliacao.linhaDia}</Text>
          </View>
        )}

        {itens.length > 0 && (
          <>
            <View style={styles.secaoLinha}>
              <Text style={[styles.secao, { marginTop: 0, marginBottom: 0 }]}>No seu prato</Text>
              {itens.length >= 2 && (
                <TouchableOpacity onPress={() => { setNomeCombo(""); setSalvandoCombo(true); }} style={styles.salvarCombo} accessibilityRole="button" accessibilityLabel="Salvar este prato como atalho">
                  <Feather name="bookmark" size={14} color={colors.primary} />
                  <Text style={styles.salvarComboTxt}>Salvar como atalho</Text>
                </TouchableOpacity>
              )}
            </View>
            <View style={styles.card}>
              {itens.map((it, i) => {
                const al = alimentoDoItem(it);
                if (!al) return null;
                const n = nutrientes(al, it.gramas);
                return (
                  <TouchableOpacity
                    key={it.alimentoId}
                    onPress={() => abrirGramas(al)}
                    style={[styles.linha, i < itens.length - 1 && styles.linhaDivisor]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.linhaNome}>{al.nome}</Text>
                      <Text style={styles.linhaInfo}>
                        {descreverQuantidade(al, it.gramas)}{descreverQuantidade(al, it.gramas) !== `${Math.round(it.gramas)} g` ? ` · ${Math.round(it.gramas)} g` : ""}
                        {idsDaFoto.includes(it.alimentoId) || it.alimentoId.startsWith("foto-") ? " · reconhecido pela foto · toque para ajustar" : ""}
                      </Text>
                    </View>
                    <Text style={styles.linhaKcal}>{n.kcal} kcal</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </>
        )}

        {/* Atalhos: repetir, pratos salvos e o que costuma comer */}
        {habitos.ultimo && itens.length === 0 && (
          <TouchableOpacity
            style={styles.repetir}
            activeOpacity={0.8}
            onPress={() => juntarAoPrato(habitos.ultimo!.itens)}
            accessibilityRole="button"
            accessibilityLabel={`Repetir ${nome} de ${quandoFoi(habitos.ultimo.dia)}`}
          >
            <View style={styles.repetirIcone}><Feather name="repeat" size={18} color={colors.primary} /></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.repetirTitulo}>Repetir {nome.toLowerCase()} de {quandoFoi(habitos.ultimo.dia)}</Text>
              <Text style={styles.repetirSub} numberOfLines={1}>
                {habitos.ultimo.itens.map((i) => alimentoDoItem(i)?.nome.split(",")[0]).filter(Boolean).join(", ")} · {Math.round(totais(habitos.ultimo.itens).kcal)} kcal
              </Text>
            </View>
            <Feather name="plus-circle" size={20} color={colors.primary} />
          </TouchableOpacity>
        )}
        {combos.length > 0 && (
          <>
            <Text style={styles.secaoPequena}>Minhas refeições</Text>
            <View style={styles.grade}>
              {combos.map((c) => (
                <TouchableOpacity
                  key={c.id}
                  onPress={() => juntarAoPrato(c.itens)}
                  onLongPress={() => apagarCombo(c)}
                  style={styles.chip}
                  accessibilityRole="button"
                  accessibilityLabel={`${c.nome}, ${Math.round(totais(c.itens).kcal)} calorias. Segure para remover`}
                >
                  <Feather name="bookmark" size={13} color={colors.primary} />
                  <Text style={styles.chipTxt}>{c.nome} · {Math.round(totais(c.itens).kcal)} kcal</Text>
                </TouchableOpacity>
              ))}
            </View>
          </>
        )}
        {habitos.frequentes.length > 0 && (
          <>
            <Text style={styles.secaoPequena}>Você costuma comer</Text>
            <View style={styles.grade}>
              {habitos.frequentes.map((it) => {
                const al = alimentoDoItem(it);
                if (!al) return null;
                const marcado = gramasDe(al.id) !== undefined;
                return (
                  <TouchableOpacity
                    key={it.alimentoId}
                    onPress={() => (marcado ? abrirGramas(al) : adicionarRapido(al, it.gramas))}
                    style={[styles.chip, marcado && styles.chipMarcado]}
                    accessibilityLabel={`${al.nome}, ${descreverQuantidade(al, it.gramas)}${marcado ? ", já no prato" : ""}`}
                  >
                    {marcado && <Feather name="check" size={14} color="#fff" />}
                    <Text style={[styles.chipTxt, marcado && styles.chipTxtMarcado]}>{al.nome.split(",")[0]} · {descreverQuantidade(al, it.gramas)}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </>
        )}

        {/* Seleção manual */}
        <Text style={styles.secao}>{idsDaFoto.length > 0 ? "Faltou algo? Adicione o que comeu" : "Ou marque o que comeu"}</Text>
        <View style={styles.busca}>
          <Feather name="search" size={16} color={colors.textSecondary} />
          <TextInput
            style={styles.buscaInput}
            placeholder="Buscar alimento"
            placeholderTextColor={colors.textSecondary}
            value={busca}
            onChangeText={setBusca}
            returnKeyType="search"
          />
          {busca !== "" && (
            <TouchableOpacity onPress={() => setBusca("")}>
              <Feather name="x" size={16} color={colors.textSecondary} />
            </TouchableOpacity>
          )}
        </View>

        {busca === "" && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.abas}>
            {categoriasOrdenadas.map((c) => (
              <TouchableOpacity
                key={c.chave}
                onPress={() => setCategoria(c.chave)}
                style={[styles.aba, categoria === c.chave && styles.abaAtiva]}
              >
                <Text style={[styles.abaTxt, categoria === c.chave && styles.abaTxtAtiva]}>{c.nome}</Text>
              </TouchableOpacity>
            ))}
            {meusVisiveis.length > 0 && (
              <TouchableOpacity
                onPress={() => setCategoria("meus")}
                style={[styles.aba, categoria === "meus" && styles.abaAtiva]}
              >
                <Text style={[styles.abaTxt, categoria === "meus" && styles.abaTxtAtiva]}>Meus alimentos</Text>
              </TouchableOpacity>
            )}
          </ScrollView>
        )}

        <Text style={styles.dicaBusca}>Toque para pôr no prato. Toque de novo para mudar a quantidade.</Text>
        <View style={styles.grade}>
          {lista.length === 0 && (
            <Text style={styles.vazio}>
              {busca.trim() ? (buscando ? `Procurando "${busca.trim()}"...` : `Não achamos "${busca.trim()}".`) : "Nada por aqui ainda."}
            </Text>
          )}
          {lista.map((al) => {
            const g = gramasDe(al.id);
            const marcado = g !== undefined;
            return (
              <TouchableOpacity
                key={al.id}
                onPress={() => (marcado ? abrirGramas(al) : adicionarRapido(al))}
                onLongPress={al.personalizado ? () => removerPersonalizado(al) : undefined}
                style={[styles.chip, marcado && styles.chipMarcado]}
                accessibilityLabel={`${al.nome}${marcado ? `, ${g} gramas` : ""}`}
              >
                {marcado && <Feather name="check" size={14} color="#fff" />}
                <Text style={[styles.chipTxt, marcado && styles.chipTxtMarcado]}>
                  {al.nome}
                  {marcado ? ` · ${g} g` : ""}
                </Text>
              </TouchableOpacity>
            );
          })}
          <TouchableOpacity
            onPress={() => abrirCriar(busca)}
            style={styles.chipCriar}
            accessibilityRole="button"
            accessibilityLabel="Criar um alimento que não está na lista"
          >
            <Feather name="plus" size={14} color={colors.primary} />
            <Text style={styles.chipCriarTxt}>
              {busca.trim() && lista.length === 0 ? `Criar "${busca.trim()}"` : "Criar alimento"}
            </Text>
          </TouchableOpacity>
        </View>
        {truncada && <Text style={styles.dicaBusca}>Mostrando os 60 primeiros. Digite mais letras para refinar.</Text>}
        <Text style={styles.dicaBusca}>Valores aproximados por 100 g. Fontes: TACO (Unicamp) e Open Food Facts.</Text>
        {meusVisiveis.length > 0 && categoria === "meus" && !busca.trim() && (
          <Text style={styles.dicaBusca}>Segure um alimento seu para removê-lo da lista.</Text>
        )}

      </ScrollView>

      <View style={[styles.rodape, { bottom: alturaTeclado, paddingBottom: tecladoAberto ? 12 : 28 + insets.bottom }]}>
        <View>
          <Text style={styles.rodapeKcal}>{usandoEstimativa ? "≈ " : ""}{Math.round(total.kcal)} kcal</Text>
          <Text style={styles.rodapeMacros}>
            P {Math.round(total.proteina)} g · C {Math.round(total.carbo)} g · G {Math.round(total.gordura)} g
          </Text>
          {avaliacao && cor && (
            <Text style={[styles.rodapeStatus, { color: cor.texto }]}>{avaliacao.titulo}</Text>
          )}
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          {jaRegistrada && (
            <TouchableOpacity
              onPress={apagarRegistro}
              style={[styles.ajusteBtn, { borderWidth: 1, borderColor: colors.erroTexto }]}
              accessibilityRole="button"
              accessibilityLabel={`Apagar registro de ${nome}`}
            >
              <Feather name="trash-2" size={18} color={colors.erroTexto} />
            </TouchableOpacity>
          )}
          <TouchableOpacity style={styles.salvar} onPress={salvar} activeOpacity={0.85}>
            <Text style={styles.salvarTxt}>Salvar refeição</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Quantidade em gramas */}
      <Modal visible={!!editando} transparent animationType="slide" onRequestClose={() => setEditando(null)}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
            <View style={styles.fundoModal}>
              <TouchableWithoutFeedback>
                <View style={[styles.folha, { paddingBottom: 34 + insets.bottom }]}>
                  <View style={styles.folhaTopo}>
                    <Text style={styles.folhaTitulo}>{editando?.nome}</Text>
                    <TouchableOpacity onPress={() => setEditando(null)} accessibilityLabel="Fechar">
                      <Feather name="x" size={20} color={colors.textSecondary} />
                    </TouchableOpacity>
                  </View>
                  <Text style={styles.folhaPergunta}>Quanto você comeu?</Text>

                  <View style={styles.ajuste}>
                    <TouchableOpacity style={styles.ajusteBtn} onPress={() => ajustar(-passo)}>
                      <Feather name="minus" size={18} color={colors.primary} />
                    </TouchableOpacity>
                    <View style={styles.campoGramas}>
                      <TextInput
                        style={styles.gramasInput}
                        value={gramasTexto}
                        onChangeText={(t) => { setGramasTexto(t); setErroGramas(""); }}
                        keyboardType="decimal-pad"
                        inputAccessoryViewID={ID_BARRA_TECLADO}
                        maxLength={5}
                        selectTextOnFocus
                      />
                      <Text style={styles.gramasUn}>g</Text>
                    </View>
                    <TouchableOpacity style={styles.ajusteBtn} onPress={() => ajustar(passo)}>
                      <Feather name="plus" size={18} color={colors.primary} />
                    </TouchableOpacity>
                  </View>

                  {opcoes.length > 0 && (
                    <View style={styles.opcoesQtd}>
                      {opcoes.map((o) => {
                        const ativa = Math.abs(gramasAtuais - o.gramas) < 0.5;
                        return (
                          <TouchableOpacity
                            key={o.rotulo}
                            onPress={() => { setGramasTexto(String(o.gramas)); setErroGramas(""); }}
                            style={[styles.opcaoQtd, ativa && styles.opcaoQtdAtiva]}
                            accessibilityRole="button"
                            accessibilityLabel={`${o.rotulo}, ${o.gramas} gramas`}
                          >
                            <Text style={[styles.opcaoQtdTxt, ativa && styles.opcaoQtdTxtAtiva]}>{o.rotulo}</Text>
                            <Text style={[styles.opcaoQtdG, ativa && styles.opcaoQtdTxtAtiva]}>{o.gramas} g</Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  )}
                  {editando?.medida && <Text style={styles.previa}>Dica: {editando.medida}</Text>}
                  {erroGramas !== "" && <Text style={styles.erro}>{erroGramas}</Text>}
                  {previa && !erroGramas && (
                    <Text style={styles.previa}>
                      ≈ {previa.kcal} kcal · P {previa.proteina} g · C {previa.carbo} g · G {previa.gordura} g
                    </Text>
                  )}

                  <TouchableOpacity style={styles.salvar} onPress={confirmarGramas} activeOpacity={0.85}>
                    <Text style={styles.salvarTxt}>{editando && gramasDe(editando.id) !== undefined ? "Atualizar" : "Adicionar ao prato"}</Text>
                  </TouchableOpacity>
                  {editando && gramasDe(editando.id) !== undefined && (
                    <TouchableOpacity onPress={removerEditando} style={styles.remover}>
                      <Text style={styles.removerTxt}>Remover do prato</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </TouchableWithoutFeedback>
            </View>
          </TouchableWithoutFeedback>
        </KeyboardAvoidingView>
        <BarraTeclado />
      </Modal>

      {/* Criar um alimento que não está no catálogo */}
      <Modal visible={criando} transparent animationType="slide" onRequestClose={() => setCriando(false)}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <View style={styles.fundoModal}>
            <View style={[styles.folha, { paddingBottom: 24 + insets.bottom, maxHeight: "92%" }]}>
              <View style={styles.folhaTopo}>
                <Text style={styles.folhaTitulo}>Novo alimento</Text>
                <TouchableOpacity onPress={() => setCriando(false)} accessibilityLabel="Fechar">
                  <Feather name="x" size={20} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>

              <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingBottom: 8 }}>
                <View>
                  <Text style={styles.rotuloCampo}>Nome</Text>
                  <TextInput
                    style={styles.campoTexto}
                    value={novoNome}
                    onChangeText={(t) => { setNovoNome(t); setErroNovo(""); }}
                    placeholder="Ex.: Bolo da vovó"
                    placeholderTextColor={colors.textSecondary}
                    maxLength={60}
                    returnKeyType="done"
                  />
                </View>

                <View>
                  <Text style={styles.rotuloCampo}>Categoria</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.abas} keyboardShouldPersistTaps="handled">
                    {CATEGORIAS.map((c) => (
                      <TouchableOpacity
                        key={c.chave}
                        onPress={() => setNovaCategoria(c.chave)}
                        style={[styles.aba, novaCategoria === c.chave && styles.abaAtiva]}
                      >
                        <Text style={[styles.abaTxt, novaCategoria === c.chave && styles.abaTxtAtiva]}>{c.nome}</Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>

                <View>
                  <Text style={styles.rotuloCampo}>Os valores que vou informar são...</Text>
                  <View style={styles.segmento}>
                    {([["100g", "Por 100 g"], ["porcao", "Por porção"]] as const).map(([chave, nomeModo]) => (
                      <TouchableOpacity
                        key={chave}
                        onPress={() => { setNovoModo(chave); setErroNovo(""); }}
                        style={[styles.segmentoItem, novoModo === chave && styles.segmentoAtivo]}
                      >
                        <Text style={[styles.segmentoTxt, novoModo === chave && styles.segmentoTxtAtivo]}>{nomeModo}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  <Text style={styles.ajudaCampo}>
                    {novoModo === "100g"
                      ? "É o que vem no rótulo da embalagem, na coluna \"100 g\"."
                      : "Use para uma fatia, uma unidade ou o prato que você comeu."}
                  </Text>
                </View>

                {novoModo === "porcao" && (
                  <View>
                    <Text style={styles.rotuloCampo}>Peso da porção (g)</Text>
                    <TextInput
                      style={styles.campoTexto}
                      value={novoPeso}
                      onChangeText={(t) => { setNovoPeso(t); setErroNovo(""); }}
                      keyboardType="decimal-pad"
                      inputAccessoryViewID={ID_BARRA_TECLADO}
                      placeholder="Ex.: 80"
                      placeholderTextColor={colors.textSecondary}
                      maxLength={5}
                    />
                  </View>
                )}

                <View style={styles.camposLinha}>
                  {([
                    ["Calorias (kcal)", novoKcal, setNovoKcal],
                    ["Proteínas (g)", novoProt, setNovoProt],
                    ["Carboidratos (g)", novoCarbo, setNovoCarbo],
                    ["Gorduras (g)", novoGord, setNovoGord],
                  ] as const).map(([rotulo, valor, setValor]) => (
                    <View key={rotulo} style={styles.campoMetade}>
                      <Text style={styles.rotuloCampo}>{rotulo}</Text>
                      <TextInput
                        style={styles.campoTexto}
                        value={valor}
                        onChangeText={(t) => { setValor(t); setErroNovo(""); }}
                        keyboardType="decimal-pad"
                        inputAccessoryViewID={ID_BARRA_TECLADO}
                        placeholder="0"
                        placeholderTextColor={colors.textSecondary}
                        maxLength={6}
                      />
                    </View>
                  ))}
                </View>
                <Text style={styles.ajudaCampo}>Não sabe as calorias? Deixe em branco que calculamos pelos nutrientes.</Text>

                {erroNovo !== "" && <Text style={styles.erro}>{erroNovo}</Text>}

                <TouchableOpacity style={styles.salvar} onPress={salvarNovoAlimento} activeOpacity={0.85}>
                  <Text style={styles.salvarTxt}>Salvar e escolher a quantidade</Text>
                </TouchableOpacity>
              </ScrollView>
            </View>
          </View>
        </KeyboardAvoidingView>
        <BarraTeclado />
      </Modal>

      {/* Nome do atalho */}
      <Modal visible={salvandoCombo} transparent animationType="slide" onRequestClose={() => setSalvandoCombo(false)}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
            <View style={styles.fundoModal}>
              <TouchableWithoutFeedback>
                <View style={[styles.folha, { paddingBottom: 34 + insets.bottom }]}>
                  <View style={styles.folhaTopo}>
                    <Text style={styles.folhaTitulo}>Salvar como atalho</Text>
                    <TouchableOpacity onPress={() => setSalvandoCombo(false)} accessibilityLabel="Fechar">
                      <Feather name="x" size={20} color={colors.textSecondary} />
                    </TouchableOpacity>
                  </View>
                  <Text style={styles.folhaPergunta}>Dê um nome a este prato e use quando quiser, com um toque.</Text>
                  <TextInput
                    style={styles.campoTexto}
                    value={nomeCombo}
                    onChangeText={setNomeCombo}
                    placeholder="Ex.: Meu café de sempre"
                    placeholderTextColor={colors.textSecondary}
                    maxLength={40}
                    autoFocus
                    returnKeyType="done"
                    onSubmitEditing={guardarCombo}
                  />
                  <Text style={styles.previa}>
                    {itens.length} {itens.length === 1 ? "alimento" : "alimentos"} · {Math.round(total.kcal)} kcal
                  </Text>
                  <TouchableOpacity style={[styles.salvar, nomeCombo.trim().length < 2 && { opacity: 0.5 }]} onPress={guardarCombo} activeOpacity={0.85} disabled={nomeCombo.trim().length < 2}>
                    <Text style={styles.salvarTxt}>Salvar atalho</Text>
                  </TouchableOpacity>
                </View>
              </TouchableWithoutFeedback>
            </View>
          </TouchableWithoutFeedback>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const criarStyles = (colors: Cores) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  topo: { flexDirection: "row", alignItems: "center", gap: 10, paddingTop: 56, paddingHorizontal: 20, paddingBottom: 8 },
  voltar: { width: 36, height: 36, borderRadius: 18, ...vidro(colors), alignItems: "center", justifyContent: "center" },
  topoIcone: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.verdeSuave, alignItems: "center", justifyContent: "center" },
  titulo: { fontSize: 22, fontWeight: "800", color: colors.textPrimary },
  conteudo: { padding: 20, paddingBottom: 120 },
  cta: { flexDirection: "row", alignItems: "center", gap: 14, borderWidth: 1.5, borderColor: "#FFA04D", borderRadius: 18, padding: 18 },
  ctaSombra: { borderRadius: 18, boxShadow: "0px 8px 20px rgba(232,93,4,0.32)" },
  ctaIcone: { width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(255,255,255,0.18)", alignItems: "center", justifyContent: "center" },
  ctaTitulo: { color: colors.textoSobreMarca, fontSize: 17, fontWeight: "700" },
  ctaSub: { color: "rgba(250,249,244,0.8)", fontSize: 13, marginTop: 2 },
  fotoCard: { borderRadius: 18, overflow: "hidden" },
  fotoImg: { width: "100%", height: 200 },
  fotoTrocar: { position: "absolute", top: 10, right: 10, width: 32, height: 32, borderRadius: 16, backgroundColor: "rgba(0,0,0,0.55)", alignItems: "center", justifyContent: "center" },
  galeria: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", paddingVertical: 10 },
  galeriaTxt: { color: colors.primary, fontWeight: "600", fontSize: 14 },
  aviso: { color: colors.textSecondary, fontSize: 12, lineHeight: 17 },
  secao: { fontSize: 17, fontWeight: "700", color: colors.textPrimary, marginTop: 24, marginBottom: 10 },
  busca: { flexDirection: "row", alignItems: "center", gap: 8, ...vidro(colors), borderRadius: 14, paddingHorizontal: 14, height: 46 },
  buscaInput: { flex: 1, fontSize: 15, color: colors.textPrimary },
  abas: { gap: 8, paddingVertical: 12 },
  aba: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, ...vidro(colors) },
  abaAtiva: { backgroundColor: colors.botao, borderColor: colors.primary },
  abaTxt: { fontSize: 13, fontWeight: "600", color: colors.textSecondary },
  abaTxtAtiva: { color: "#fff" },
  grade: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4 },
  chipCriar: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 22, borderWidth: 1.5, borderStyle: "dashed", borderColor: colors.primary },
  chipCriarTxt: { fontSize: 14, color: colors.primary, fontWeight: "700" },
  dicaBusca: { fontSize: 12, color: colors.textSecondary, marginTop: 8 },
  rotuloCampo: { fontSize: 13, fontWeight: "600", color: colors.textSecondary, marginBottom: 6 },
  campoTexto: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: colors.textPrimary },
  ajudaCampo: { fontSize: 12, color: colors.textSecondary, marginTop: 6 },
  camposLinha: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  campoMetade: { width: "47%" },
  segmento: { flexDirection: "row", backgroundColor: colors.fundoSuave, borderRadius: 12, padding: 3 },
  segmentoItem: { flex: 1, alignItems: "center", paddingVertical: 9, borderRadius: 10 },
  segmentoAtivo: { backgroundColor: colors.surface },
  segmentoTxt: { fontSize: 14, fontWeight: "600", color: colors.textSecondary },
  segmentoTxtAtivo: { color: colors.primary },
  vazio: { color: colors.textSecondary, paddingVertical: 12 },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 22, ...vidro(colors) },
  chipMarcado: { backgroundColor: colors.primaryLight, borderColor: colors.primaryLight },
  chipTxt: { fontSize: 14, color: colors.textPrimary, fontWeight: "500" },
  chipTxtMarcado: { color: "#fff", fontWeight: "700" },
  card: { ...vidro(colors), borderRadius: 16, paddingHorizontal: 16 },
  linha: { flexDirection: "row", alignItems: "center", paddingVertical: 12 },
  linhaDivisor: { borderBottomWidth: 1, borderBottomColor: colors.border },
  linhaNome: { fontSize: 15, fontWeight: "600", color: colors.textPrimary },
  linhaInfo: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  linhaKcal: { fontSize: 14, fontWeight: "700", color: colors.primary },
  analise: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 14 },
  analiseTxt: { color: colors.textSecondary, fontSize: 14 },
  analiseErro: { backgroundColor: colors.erroFundo, borderRadius: 12, padding: 12, marginTop: 6, gap: 6 },
  analiseErroTxt: { color: colors.erroTexto, fontSize: 13, lineHeight: 18 },
  tentar: { color: colors.primary, fontWeight: "700", fontSize: 13 },
  estimativa: { ...vidro(colors), borderRadius: 16, padding: 16, marginTop: 6, gap: 4 },
  estimativaTitulo: { fontSize: 12, fontWeight: "700", color: colors.textSecondary, textTransform: "uppercase", letterSpacing: 0.6 },
  estimativaKcal: { fontSize: 26, fontWeight: "800", color: colors.textPrimary },
  estimativaMacros: { fontSize: 13, color: colors.textPrimary },
  estimativaLista: { fontSize: 12, color: colors.textSecondary, lineHeight: 17, marginTop: 2 },
  avisoBox: { flexDirection: "row", gap: 8, backgroundColor: colors.avisoFundo, borderRadius: 10, padding: 10, marginTop: 8 },
  avisoBoxTxt: { flex: 1, fontSize: 12, lineHeight: 17, color: colors.avisoTexto },
  avaliacao: { borderRadius: 14, padding: 14, marginTop: 12, gap: 6 },
  avaliacaoTopo: { flexDirection: "row", alignItems: "center", gap: 8 },
  avaliacaoTitulo: { fontSize: 15, fontWeight: "800", flex: 1 },
  avaliacaoTxt: { fontSize: 13, lineHeight: 19 },
  avaliacaoDia: { fontSize: 12, fontWeight: "700", marginTop: 2 },
  rodapeStatus: { fontSize: 12, fontWeight: "700", marginTop: 2 },
  rodape: { position: "absolute", left: 0, right: 0, bottom: 0, flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 28 },
  rodapeKcal: { fontSize: 20, fontWeight: "800", color: colors.textPrimary },
  rodapeMacros: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  salvar: { backgroundColor: colors.botao, borderRadius: 14, paddingVertical: 14, paddingHorizontal: 22, alignItems: "center" },
  salvarTxt: { color: "#fff", fontWeight: "700", fontSize: 15 },
  fundoModal: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" },
  folha: { backgroundColor: colors.background, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 22, paddingBottom: 34, gap: 12 },
  folhaTopo: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  folhaTitulo: { fontSize: 20, fontWeight: "800", color: colors.textPrimary },
  folhaPergunta: { fontSize: 14, color: colors.textSecondary },
  ajuste: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 16, marginVertical: 6 },
  ajusteBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.verdeSuave, alignItems: "center", justifyContent: "center" },
  campoGramas: { flexDirection: "row", alignItems: "baseline", justifyContent: "center", gap: 4, minWidth: 120, borderBottomWidth: 2, borderBottomColor: colors.primary, paddingBottom: 4 },
  gramasInput: { fontSize: 36, fontWeight: "800", color: colors.textPrimary, textAlign: "center", minWidth: 80 },
  gramasUn: { fontSize: 18, fontWeight: "600", color: colors.textSecondary },
  sugerida: { textAlign: "center", color: colors.primary, fontWeight: "600", fontSize: 13 },
  erro: { textAlign: "center", color: colors.erroTexto, fontSize: 13 },
  previa: { textAlign: "center", color: colors.textSecondary, fontSize: 13 },
  remover: { alignItems: "center", paddingVertical: 6 },
  secaoLinha: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 24, marginBottom: 10 },
  secaoPequena: { fontSize: 13, fontWeight: "700", color: colors.textSecondary, textTransform: "uppercase", letterSpacing: 0.6, marginTop: 18, marginBottom: 8 },
  salvarCombo: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14, backgroundColor: colors.verdeSuave },
  salvarComboTxt: { fontSize: 12, fontWeight: "700", color: colors.primary },
  repetir: { flexDirection: "row", alignItems: "center", gap: 12, ...vidro(colors), borderRadius: 16, padding: 12, marginTop: 14 },
  repetirIcone: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.verdeSuave, alignItems: "center", justifyContent: "center" },
  repetirTitulo: { fontSize: 14, fontWeight: "700", color: colors.textPrimary },
  repetirSub: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  opcoesQtd: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8 },
  opcaoQtd: { alignItems: "center", paddingHorizontal: 12, paddingVertical: 8, borderRadius: 14, ...vidro(colors) },
  opcaoQtdAtiva: { backgroundColor: colors.botao, borderColor: colors.primary },
  opcaoQtdTxt: { fontSize: 13, fontWeight: "700", color: colors.textPrimary },
  opcaoQtdG: { fontSize: 11, color: colors.textSecondary, marginTop: 1 },
  opcaoQtdTxtAtiva: { color: "#fff" },
  removerTxt: { color: colors.erroTexto, fontWeight: "600", fontSize: 14 },
});
