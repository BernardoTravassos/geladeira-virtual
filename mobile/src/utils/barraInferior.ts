import { Animated, Easing, NativeScrollEvent, NativeSyntheticEvent } from "react-native";

/**
 * Esconde a barra inferior ao rolar para baixo e a mostra ao rolar para cima (como no app do C6).
 * O estado é um só para o app inteiro: cada tela com barra liga `aoRolar` no seu ScrollView,
 * e a BarraInferior lê `barraVisivel` (1 = à mostra, 0 = escondida).
 */
export const barraVisivel = new Animated.Value(1);

let escondida = false;
let ultimoY = 0;
let acumulado = 0;
const SENSIBILIDADE = 14; // px rolados na mesma direção antes de reagir: evita tremer com o dedo

function mover(mostrar: boolean) {
  if (escondida === !mostrar) return;
  escondida = !mostrar;
  Animated.timing(barraVisivel, {
    toValue: mostrar ? 1 : 0,
    duration: 620,
    easing: Easing.inOut(Easing.cubic),
    useNativeDriver: true,
  }).start();
}

/** Volta a barra para a tela (ao abrir uma tela, por exemplo). */
export function mostrarBarra() {
  ultimoY = 0;
  acumulado = 0;
  mover(true);
}

export function aoRolar(e: NativeSyntheticEvent<NativeScrollEvent>) {
  const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
  const y = contentOffset.y;
  const fim = contentSize.height - layoutMeasurement.height;

  // No topo, ou no "puxão" além das pontas (efeito elástico), não esconde nem decide nada.
  if (y <= 0) { ultimoY = 0; acumulado = 0; mover(true); return; }
  if (y >= fim) { ultimoY = y; return; }

  const d = y - ultimoY;
  ultimoY = y;
  if (d * acumulado < 0) acumulado = 0; // mudou de direção: recomeça a contagem
  acumulado += d;
  if (acumulado > SENSIBILIDADE) mover(false);
  else if (acumulado < -SENSIBILIDADE) mover(true);
}

/** Props prontas para espalhar num ScrollView: `<ScrollView {...rolagemBarra} />`. */
export const rolagemBarra = { onScroll: aoRolar, scrollEventThrottle: 16 } as const;
