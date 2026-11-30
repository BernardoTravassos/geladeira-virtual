import React, { useEffect, useMemo, useRef } from "react";
import { Animated, PanResponder, StyleSheet, Text, View } from "react-native";
import { useCores } from "../theme/tema";

export const VOLUME_MINIMO = 50;
export const VOLUME_MAXIMO = 1000;
const PASSO = 50;
const ALTURA = 56;
const PUXADOR = 44;

type Props = {
  valor: number;
  onMudar: (ml: number) => void;
};

/** Barra para escolher quanto bebeu: tocar ou arrastar. A água acompanha o dedo e encaixa de 50 em 50 ml. */
export default function BarraVolume({ valor, onMudar }: Props) {
  const colors = useCores();
  const largura = useRef(0);
  const inicio = useRef(0);
  const arrastando = useRef(false);
  const atual = useRef(valor);
  const mudar = useRef(onMudar);
  atual.current = valor;
  mudar.current = onMudar;

  const fracao = (ml: number) => (ml - VOLUME_MINIMO) / (VOLUME_MAXIMO - VOLUME_MINIMO);
  const posicao = useRef(new Animated.Value(fracao(valor))).current;

  // Mudança vinda de fora (atalho, valor lembrado): desliza até lá.
  useEffect(() => {
    if (!arrastando.current) Animated.spring(posicao, { toValue: fracao(valor), friction: 8, tension: 70, useNativeDriver: false }).start();
  }, [valor]); // eslint-disable-line react-hooks/exhaustive-deps

  const gesto = useMemo(() => {
    const mover = (x: number) => {
      const util = Math.max(largura.current - PUXADOR, 1);
      const f = Math.min(Math.max((x - PUXADOR / 2) / util, 0), 1);
      posicao.setValue(f); // segue o dedo sem degraus
      const ml = Math.round((VOLUME_MINIMO + f * (VOLUME_MAXIMO - VOLUME_MINIMO)) / PASSO) * PASSO;
      if (ml !== atual.current) {
        atual.current = ml;
        mudar.current(ml);
      }
    };
    const soltar = () => {
      arrastando.current = false;
      Animated.spring(posicao, { toValue: fracao(atual.current), friction: 7, tension: 90, useNativeDriver: false }).start();
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderGrant: (e) => {
        arrastando.current = true;
        inicio.current = e.nativeEvent.locationX;
      },
      onPanResponderMove: (_, g) => {
        if (Math.abs(g.dx) > 3) mover(inicio.current + g.dx);
      },
      onPanResponderRelease: (_, g) => {
        if (Math.abs(g.dx) <= 3 && Math.abs(g.dy) <= 6) mover(inicio.current); // foi um toque
        soltar();
      },
      // Se o movimento é para cima ou para baixo, a pessoa quer rolar a tela.
      onPanResponderTerminationRequest: (_, g) => Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderTerminate: soltar,
    });
  }, [posicao]); // eslint-disable-line react-hooks/exhaustive-deps

  const deslocado = posicao.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] });

  return (
    <View
      {...gesto.panHandlers}
      onLayout={(e) => { largura.current = e.nativeEvent.layout.width; }}
      style={[styles.trilho, { backgroundColor: colors.aguaChip, borderColor: colors.aguaBorda }]}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel="Quantidade de água"
      accessibilityValue={{ text: `${valor} mililitros` }}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={(e) => {
        const d = e.nativeEvent.actionName === "increment" ? PASSO : -PASSO;
        onMudar(Math.min(Math.max(valor + d, VOLUME_MINIMO), VOLUME_MAXIMO));
      }}
    >
      {/* Nada aqui dentro recebe toque: assim a posição do dedo é sempre medida na barra inteira */}
      <View pointerEvents="none" style={styles.area}>
        <View style={styles.corredor}>
          <Animated.View style={[styles.agua, { width: deslocado }]} />
          <Animated.View style={[styles.puxador, { left: deslocado }]}>
            <Text style={styles.gota}>💧</Text>
          </Animated.View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  trilho: { height: ALTURA, borderRadius: ALTURA / 2, borderWidth: 1.5, overflow: "hidden" },
  area: { flex: 1, justifyContent: "center" },
  // O corredor é onde o CENTRO do puxador anda.
  corredor: { marginHorizontal: PUXADOR / 2 + 4, height: PUXADOR, justifyContent: "center" },
  agua: { position: "absolute", left: -(PUXADOR / 2), height: PUXADOR, borderRadius: PUXADOR / 2, backgroundColor: "#5CC2F2", paddingRight: PUXADOR / 2 },
  puxador: {
    position: "absolute", marginLeft: -PUXADOR / 2, width: PUXADOR, height: PUXADOR, borderRadius: PUXADOR / 2,
    backgroundColor: "#FFFFFF", borderWidth: 3, borderColor: "#1C86C6", alignItems: "center", justifyContent: "center",
    elevation: 4, shadowColor: "#0B4A70", shadowOpacity: 0.3, shadowRadius: 5, shadowOffset: { width: 0, height: 2 },
  },
  gota: { fontSize: 18 },
});
