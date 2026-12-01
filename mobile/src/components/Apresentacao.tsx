import React, { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Logo, { CENTRO_DA_FOLHA } from "./Logo";
import { InteriorGeladeira, PortaDentro, PortaFrente } from "./GeladeiraAberta";

const VERDE = "#1F5D3A";
const VERDE_FUNDO = "#123D26";
const CREME = "#FAF9F4";
const LARANJA = "#FF7A45";
const TAM = 300; // lado do quadro: o mascote e a geladeira aberta usam a mesma grade 100×100
const u = TAM / 100;
const ABERTURA = 118; // quanto a porta gira, em graus

// Cada frase tem um começo discreto e um final em destaque, maior e colorido.
const FRASES = [
  { antes: "Prepare-se para", destaque: "uma nova experiência" },
  { antes: "Respire fundo e", destaque: "sinta a mudança" },
  { antes: "Cuidar de você começa", destaque: "pela sua geladeira" },
];

const PASSOS: { icone: keyof typeof Feather.glyphMap; titulo: string; texto: string }[] = [
  { icone: "heart", titulo: "Um passo de cada vez", texto: "Não precisa ser perfeito. Cada escolha de hoje conta." },
  { icone: "camera", titulo: "Registre seu prato", texto: "Fotografe ou escolha os alimentos e acompanhe calorias e nutrientes." },
  { icone: "droplet", titulo: "Água em dia", texto: "Acompanhe sua meta e receba lembretes para beber água." },
  { icone: "users", titulo: "Você não está só", texto: "Receitas para a sua rotina e acompanhamento com nutricionista." },
  { icone: "target", titulo: "Agora é sobre você", texto: "Responda algumas perguntas para montarmos as suas metas." },
];

/**
 * Trajetória de uma folha solta da árvore, em quadros: ela plana de um lado para o outro, quase para
 * (e até sobe um pouco) nas pontas de cada balanço, inclina para o lado em que vai e vira no ar
 * mostrando a face. Tudo perde força até ela pousar, parada, no lugar.
 */
const QUEDA_FOLHA = (() => {
  const N = 90;
  const passos = Array.from({ length: N + 1 }, (_, i) => i / N);
  const balancos = 2.5; // idas e voltas
  const fase = (t: number) => Math.PI * 2 * balancos * t;
  const forca = (t: number) => Math.pow(1 - t, 0.75); // vai se acalmando
  return {
    passos,
    // fração da altura da tela (negativo = acima do lugar de pouso)
    altura: passos.map((t) => -0.68 * Math.pow(1 - t, 1.2) - 0.035 * forca(t) * Math.sin(fase(t)) ** 2),
    lado: passos.map((t) => 105 * forca(t) * Math.sin(fase(t))),
    giro: passos.map((t) => `${(-42 * forca(t) * Math.sin(fase(t))).toFixed(2)}deg`),
    vira: passos.map((t) => `${(62 * forca(t) * Math.sin(fase(t) * 0.5 + 0.9)).toFixed(2)}deg`),
    deita: passos.map((t) => `${(48 * forca(t) * Math.cos(fase(t)) ** 2).toFixed(2)}deg`),
  };
})();

type Props = { onFim: () => void };

/**
 * Abertura de quem entra pela primeira vez, antes das perguntas:
 * frases → o mascote cai → as folhas pousam na cabeça → ele vira a geladeira → a porta abre →
 * "entramos" na geladeira → recados.
 */
export default function Apresentacao({ onFim }: Props) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [cena, setCena] = useState<"frases" | "geladeira" | "passos">("frases");
  const [frase, setFrase] = useState(0);
  const [passo, setPasso] = useState(0);

  const texto = useRef(new Animated.Value(0)).current;
  const queda = useRef(new Animated.Value(0)).current;
  const amassa = useRef(new Animated.Value(0)).current;
  const folha = useRef(new Animated.Value(0)).current;
  const troca = useRef(new Animated.Value(0)).current;
  const porta = useRef(new Animated.Value(0)).current;
  const zoom = useRef(new Animated.Value(0)).current;
  const entrada = useRef(new Animated.Value(0)).current;

  // Quem desligou as animações no celular vai direto aos recados.
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then((reduzir) => { if (reduzir) setCena("passos"); }).catch(() => {});
  }, []);

  // 1) Frases que aparecem e somem.
  useEffect(() => {
    if (cena !== "frases") return;
    texto.setValue(0);
    const a = Animated.sequence([
      Animated.timing(texto, { toValue: 1, duration: 900, useNativeDriver: true }),
      Animated.delay(1700),
      Animated.timing(texto, { toValue: 0, duration: 700, useNativeDriver: true }),
    ]);
    a.start(({ finished }) => {
      if (!finished) return;
      if (frase < FRASES.length - 1) setFrase(frase + 1);
      else setCena("geladeira");
    });
    return () => a.stop();
  }, [cena, frase, texto]);

  // 2) Geladeira, folha, porta e mergulho.
  useEffect(() => {
    if (cena !== "geladeira") return;
    const a = Animated.sequence([
      Animated.timing(queda, { toValue: 1, duration: 750, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      // Bate no "chão": achata e volta.
      Animated.timing(amassa, { toValue: 1, duration: 110, useNativeDriver: true }),
      Animated.spring(amassa, { toValue: 0, friction: 4, tension: 120, useNativeDriver: true }),
      // Linear: o ritmo (acelerar, planar, assentar) já está desenhado na trajetória.
      Animated.timing(folha, { toValue: 1, duration: 4200, easing: Easing.linear, useNativeDriver: true }),
      Animated.delay(500),
      // O personagem dá lugar à geladeira de frente, que se abre.
      Animated.timing(troca, { toValue: 1, duration: 450, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.delay(300),
      Animated.timing(porta, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }),
      Animated.delay(1100), // tempo de ver a geladeira cheia
      Animated.timing(zoom, { toValue: 1, duration: 1100, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
    ]);
    a.start(({ finished }) => { if (finished) setCena("passos"); });
    return () => a.stop();
  }, [cena, queda, amassa, folha, troca, porta, zoom]);

  // 3) Cada recado entra suavemente.
  useEffect(() => {
    if (cena !== "passos") return;
    entrada.setValue(0);
    Animated.timing(entrada, { toValue: 1, duration: 650, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [cena, passo, entrada]);

  const atual = PASSOS[passo];
  const ultimo = passo === PASSOS.length - 1;

  return (
    <View style={[styles.tela, cena === "passos" && { backgroundColor: VERDE }]}>
      {cena === "frases" && (
        <Animated.View
          accessible
          accessibilityLabel={`${FRASES[frase].antes} ${FRASES[frase].destaque}`}
          style={[styles.bloco, { opacity: texto, transform: [{ translateY: texto.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }] }]}
        >
          <Text style={styles.fraseAntes}>{FRASES[frase].antes}</Text>
          {/* O destaque cresce um instante depois, para o olhar ir até ele */}
          <Animated.Text
            style={[styles.fraseDestaque, { transform: [{ scale: texto.interpolate({ inputRange: [0, 1], outputRange: [0.86, 1] }) }] }]}
          >
            {FRASES[frase].destaque}
          </Animated.Text>
          <Animated.View style={[styles.traco, { transform: [{ scaleX: texto }] }]} />
        </Animated.View>
      )}

      {cena === "geladeira" && (
        <Animated.View
          style={{
            width: TAM,
            height: TAM,
            transform: [
              { translateY: queda.interpolate({ inputRange: [0, 1], outputRange: [-height, 0] }) },
              // O mergulho aproxima o miolo da geladeira (um pouco abaixo do centro do quadro).
              { translateY: zoom.interpolate({ inputRange: [0, 1], outputRange: [0, -8 * u * 14] }) },
              { scale: zoom.interpolate({ inputRange: [0, 1], outputRange: [1, 14] }) },
              { scaleX: amassa.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] }) },
              { scaleY: amassa.interpolate({ inputRange: [0, 1], outputRange: [1, 0.88] }) },
            ],
          }}
        >
          <Animated.View
            style={[StyleSheet.absoluteFill, { opacity: troca.interpolate({ inputRange: [0, 0.6], outputRange: [1, 0], extrapolate: "clamp" }) }]}
          >
            <Logo tamanho={TAM} parte="corpo" />
          </Animated.View>

          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              {
                opacity: troca.interpolate({ inputRange: [0.25, 0.85], outputRange: [0, 1], extrapolate: "clamp" }),
                transform: [{ scale: troca.interpolate({ inputRange: [0, 0.7, 1], outputRange: [0.9, 1.04, 1] }) }],
              },
            ]}
          >
            <InteriorGeladeira tamanho={TAM} />

            {/* A porta gira presa na lateral esquerda */}
            <Animated.View
              style={[
                styles.porta,
                {
                  transform: [
                    { perspective: 900 },
                    { rotateY: porta.interpolate({ inputRange: [0, 1], outputRange: ["0deg", `-${ABERTURA}deg`] }) },
                  ],
                },
              ]}
            >
              <PortaFrente largura={56 * u} altura={70 * u} />
              {/* Passou de 90°: passa a mostrar o lado de dentro */}
              <Animated.View
                style={[
                  StyleSheet.absoluteFill,
                  { opacity: porta.interpolate({ inputRange: [0, 90 / ABERTURA - 0.001, 90 / ABERTURA, 1], outputRange: [0, 0, 1, 1] }) },
                ]}
              >
                <PortaDentro largura={56 * u} altura={70 * u} />
              </Animated.View>
            </Animated.View>

          </Animated.View>

          {/* A folha cai como de uma árvore, girando em torno dela mesma */}
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              {
                transformOrigin: CENTRO_DA_FOLHA,
                opacity: folha.interpolate({ inputRange: [0, 0.06], outputRange: [0, 1], extrapolate: "clamp" }),
                transform: [
                  { perspective: 700 },
                  // Assenta no topo da geladeira, um pouco mais alto que a cabeça do mascote.
                  { translateY: troca.interpolate({ inputRange: [0, 1], outputRange: [0, -2.3 * u] }) },
                  { translateY: folha.interpolate({ inputRange: QUEDA_FOLHA.passos, outputRange: QUEDA_FOLHA.altura.map((v) => v * height) }) },
                  { translateX: folha.interpolate({ inputRange: QUEDA_FOLHA.passos, outputRange: QUEDA_FOLHA.lado }) },
                  { rotateZ: folha.interpolate({ inputRange: QUEDA_FOLHA.passos, outputRange: QUEDA_FOLHA.giro }) },
                  { rotateY: folha.interpolate({ inputRange: QUEDA_FOLHA.passos, outputRange: QUEDA_FOLHA.vira }) },
                  { rotateX: folha.interpolate({ inputRange: QUEDA_FOLHA.passos, outputRange: QUEDA_FOLHA.deita }) },
                ],
              },
            ]}
          >
            <Logo tamanho={TAM} parte="folha" />
          </Animated.View>
        </Animated.View>
      )}

      {/* No fim do mergulho a luz de dentro toma a tela e vira o verde dos recados */}
      {cena === "geladeira" && (
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: VERDE, opacity: zoom.interpolate({ inputRange: [0, 0.65, 1], outputRange: [0, 0, 1] }) }]}
        />
      )}

      {cena === "passos" && (
        <>
          <View style={styles.bolha1} />
          <View style={styles.bolha2} />
          <Animated.View
            style={[styles.passo, { opacity: entrada, transform: [{ scale: entrada.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) }] }]}
          >
            <View style={styles.selo}><Feather name={atual.icone} size={34} color={LARANJA} /></View>
            <Text style={styles.titulo}>{atual.titulo}</Text>
            <Text style={styles.texto}>{atual.texto}</Text>
          </Animated.View>
          <View style={[styles.rodape, { bottom: 28 + insets.bottom }]}>
            <View style={styles.pontos}>
              {PASSOS.map((p, i) => <View key={p.titulo} style={[styles.ponto, i === passo && styles.pontoAtivo]} />)}
            </View>
            <TouchableOpacity
              style={styles.botao}
              activeOpacity={0.85}
              accessibilityRole="button"
              onPress={() => (ultimo ? onFim() : setPasso(passo + 1))}
            >
              <Text style={styles.botaoTxt}>{ultimo ? "Vamos começar" : "Continuar"}</Text>
            </TouchableOpacity>
          </View>
        </>
      )}

      <TouchableOpacity style={[styles.pular, { top: 14 + insets.top }]} onPress={onFim} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }} accessibilityRole="button">
        <Text style={styles.pularTxt}>Pular</Text>
      </TouchableOpacity>
    </View>
  );
}

// A abertura tem cores de marca fixas, iguais no modo claro e no escuro.
const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: VERDE_FUNDO, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  bloco: { alignItems: "center", paddingHorizontal: 28, gap: 8 },
  fraseAntes: { color: "#CFE8D8", fontSize: 22, fontWeight: "300", letterSpacing: 0.6, textAlign: "center" },
  fraseDestaque: { color: CREME, fontSize: 38, lineHeight: 46, fontWeight: "900", letterSpacing: -0.5, textAlign: "center" },
  traco: { width: 64, height: 5, borderRadius: 3, backgroundColor: LARANJA, marginTop: 12 },
  porta: { position: "absolute", left: 22 * u, top: 22 * u, width: 56 * u, height: 70 * u, transformOrigin: "left" },
  passo: { alignItems: "center", paddingHorizontal: 36, gap: 14 },
  selo: { width: 84, height: 84, borderRadius: 30, backgroundColor: CREME, alignItems: "center", justifyContent: "center", marginBottom: 8 },
  titulo: { color: CREME, fontSize: 24, fontWeight: "800", textAlign: "center" },
  texto: { color: "#DDEFE3", fontSize: 15, lineHeight: 22, textAlign: "center" },
  rodape: { position: "absolute", left: 24, right: 24, gap: 18, alignItems: "center" },
  pontos: { flexDirection: "row", gap: 8 },
  ponto: { width: 7, height: 7, borderRadius: 4, backgroundColor: "rgba(250,249,244,0.35)" },
  pontoAtivo: { width: 22, backgroundColor: LARANJA },
  botao: { alignSelf: "stretch", height: 52, borderRadius: 16, backgroundColor: CREME, alignItems: "center", justifyContent: "center" },
  botaoTxt: { color: VERDE, fontSize: 15, fontWeight: "800" },
  pular: { position: "absolute", right: 22 },
  pularTxt: { color: "rgba(250,249,244,0.7)", fontSize: 13 },
  bolha1: { position: "absolute", width: 280, height: 280, borderRadius: 140, backgroundColor: "rgba(255,255,255,0.06)", top: -80, right: -90 },
  bolha2: { position: "absolute", width: 200, height: 200, borderRadius: 100, backgroundColor: "rgba(255,255,255,0.05)", bottom: 90, left: -90 },
});
