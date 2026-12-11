import React, { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, LayoutChangeEvent, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useTema } from "../theme/tema";
import { vidro } from "../theme/colors";

export type ItemNoPrato = { id: string; nome: string; emoji: string; bebida: boolean };

const ALTURA = 176;

/** Um alimento no prato: já nasce no lugar e "cai" de cima; se o prato reorganizar, desliza para o novo ponto. */
function Pecinha({ x, y, tamanho, item, aoToque }: { x: number; y: number; tamanho: number; item: ItemNoPrato; aoToque: () => void }) {
  const pos = useRef(new Animated.ValueXY({ x, y })).current;
  const queda = useRef(new Animated.Value(-90)).current;
  const escala = useRef(new Animated.Value(1.6)).current;
  const opac = useRef(new Animated.Value(0)).current;
  const primeira = useRef(true);

  useEffect(() => {
    Animated.parallel([
      Animated.spring(queda, { toValue: 0, friction: 5, tension: 90, useNativeDriver: true }),
      Animated.spring(escala, { toValue: 1, friction: 6, tension: 120, useNativeDriver: true }),
      Animated.timing(opac, { toValue: 1, duration: 140, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    ]).start();
  }, [queda, escala, opac]);

  useEffect(() => {
    if (primeira.current) { primeira.current = false; return; }
    Animated.spring(pos, { toValue: { x, y }, friction: 7, tension: 80, useNativeDriver: true }).start();
  }, [x, y, pos]);

  return (
    <Animated.View
      style={[
        s.peca,
        { width: tamanho + 8, height: tamanho + 8, opacity: opac, transform: [{ translateX: pos.x }, { translateY: Animated.add(pos.y, queda) }, { scale: escala }] },
      ]}
    >
      <TouchableOpacity activeOpacity={0.7} onPress={aoToque} accessibilityRole="button" accessibilityLabel={`${item.nome}, toque para ajustar`} style={s.toque}>
        <Text style={{ fontSize: tamanho, lineHeight: tamanho + 6 }}>{item.emoji}</Text>
      </TouchableOpacity>
    </Animated.View>
  );
}

/**
 * O prato da refeição: começa vazio e cada alimento adicionado cai em cima dele.
 * Bebidas ficam ao lado, "na mesa". Tocar num alimento abre o ajuste de quantidade.
 */
export default function PratoVisual({ itens, aoToque }: { itens: ItemNoPrato[]; aoToque: (id: string) => void }) {
  const { cores, escuro } = useTema();
  const [largura, setLargura] = useState(0);
  const comidas = useMemo(() => itens.filter((i) => !i.bebida), [itens]);
  const bebidas = useMemo(() => itens.filter((i) => i.bebida), [itens]);

  const D = ALTURA - 24; // diâmetro do prato
  const cx = largura === 0 ? 0 : bebidas.length > 0 ? largura * 0.38 : largura / 2;
  const cy = ALTURA / 2;

  // Posições dentro do prato: 1 no centro, 2 lado a lado, 3+ em volta (até 7; o resto vira "+N").
  const visiveis = comidas.slice(0, 7);
  const n = visiveis.length;
  const r = D * 0.27;
  const tamanho = n <= 1 ? 52 : n <= 2 ? 44 : n <= 4 ? 38 : 31;
  const posicoes = visiveis.map((_, i) => {
    if (n === 1) return { x: 0, y: 0 };
    if (n === 2) return { x: (i === 0 ? -1 : 1) * r * 0.75, y: 0 };
    const ang = (-90 + (360 / n) * i) * (Math.PI / 180);
    return { x: Math.cos(ang) * r * 1.05, y: Math.sin(ang) * r * 1.05 };
  });

  const bTam = bebidas.length > 2 ? 30 : 38;

  return (
    <View style={[s.mesa, vidro(cores)]} onLayout={(e: LayoutChangeEvent) => setLargura(e.nativeEvent.layout.width)}>
      {largura > 0 && (
        <>
          {/* Prato */}
          <View style={[s.prato, { width: D, height: D, borderRadius: D / 2, left: cx - D / 2, top: cy - D / 2, backgroundColor: escuro ? "#E4EFEA" : "#FFFFFF" }]}>
            <View style={[s.fundoPrato, { width: D * 0.72, height: D * 0.72, borderRadius: D * 0.36, borderColor: escuro ? "#C5D8D0" : "#E3EEE9", backgroundColor: escuro ? "#EEF6F2" : "#F8FCFA" }]}>
              {n === 0 && <Text style={s.vazio}>Prato{"\n"}vazio</Text>}
            </View>
          </View>

          {visiveis.map((it, i) => (
            <Pecinha key={it.id} item={it} tamanho={tamanho} x={cx + posicoes[i].x - (tamanho + 8) / 2} y={cy + posicoes[i].y - (tamanho + 8) / 2} aoToque={() => aoToque(it.id)} />
          ))}
          {comidas.length > 7 && (
            <View style={[s.mais, { left: cx + D * 0.28, top: cy + D * 0.28 }]}>
              <Text style={s.maisTxt}>+{comidas.length - 7}</Text>
            </View>
          )}

          {/* Bebidas na mesa, ao lado do prato */}
          {bebidas.slice(0, 3).map((b, i) => {
            const qtd = Math.min(bebidas.length, 3);
            const caixa = bTam + 18;
            const esquerda = largura * 0.38 + D / 2 + 8;
            const x = esquerda + (largura - 8 - esquerda - caixa) / 2;
            const y = ALTURA / 2 - (qtd * caixa) / 2 + i * caixa;
            return (
              <View key={b.id} style={{ position: "absolute", left: x, top: y, width: caixa, height: caixa }} pointerEvents="box-none">
                <View style={[s.pires, { left: 0, width: caixa, top: bTam + 2, backgroundColor: escuro ? "#E4EFEA" : "#FFFFFF" }]} />
                <Pecinha item={b} tamanho={bTam} x={(caixa - (bTam + 8)) / 2} y={0} aoToque={() => aoToque(b.id)} />
              </View>
            );
          })}
        </>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  mesa: { height: ALTURA, borderRadius: 24, marginHorizontal: 20, overflow: "hidden" },
  prato: { position: "absolute", alignItems: "center", justifyContent: "center", boxShadow: "0px 6px 14px rgba(0,0,0,0.22)" },
  fundoPrato: { borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  vazio: { color: "#8BA39A", fontSize: 12, fontWeight: "700", textAlign: "center", lineHeight: 16 },
  peca: { position: "absolute", left: 0, top: 0, alignItems: "center", justifyContent: "center" },
  toque: { alignItems: "center", justifyContent: "center" },
  mais: { position: "absolute", minWidth: 28, height: 22, paddingHorizontal: 6, borderRadius: 11, backgroundColor: "#FF8A2A", alignItems: "center", justifyContent: "center" },
  maisTxt: { color: "#fff", fontSize: 11, fontWeight: "800" },
  pires: { position: "absolute", height: 10, borderRadius: 6, boxShadow: "0px 3px 6px rgba(0,0,0,0.2)" },
});
