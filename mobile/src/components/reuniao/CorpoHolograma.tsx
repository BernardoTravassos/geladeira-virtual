import React, { useEffect, useMemo, useRef, useState } from "react";
import { PanResponder, StyleSheet, Text, View } from "react-native";
import Svg, { Ellipse, Line, Path } from "react-native-svg";
import { HUD } from "./hud";
import {
  aproximar, canalGiro, corDoCalor, desenhar, difAngulo, montarAneis, nomeDaRegiao, projetar, regiaoNoToque, REGIOES,
  type Base, type Desenho, type EstadoCorpo, type Regiao,
} from "../../utils/corpo";

type Props = {
  base: Base;
  estado: EstadoCorpo;
  /** Só a nutricionista gira com o dedo e toca nas regiões. */
  editavel: boolean;
  /** Só desenha (e gasta bateria) com a aba à vista. */
  ativo: boolean;
  altura: number;
  aoGirar?: (graus: number) => void;
  aoMudar?: (patch: Partial<EstadoCorpo>) => void;
};

const IDS = REGIOES.map((r) => r.id);
const kg = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1, minimumFractionDigits: 1 });
const sinal = (n: number, un: string, casas = 1) => `${n > 0.05 ? "+" : n < -0.05 ? "−" : ""}${Math.abs(n).toLocaleString("pt-BR", { maximumFractionDigits: casas, minimumFractionDigits: casas })}${un}`;

/**
 * Holograma do corpo: gira devagar, a nutricionista arrasta para virar e toca numa
 * região para apontá-la. A forma muda com o cenário (calorias, água, treino, semanas)
 * e a cor de cada região vai de ciano (ok) a rosa (atenção).
 */
export default function CorpoHolograma({ base, estado, editavel, ativo, altura, aoGirar, aoMudar }: Props) {
  const [largura, setLargura] = useState(320);
  const [, pintar] = useState(0);

  const alvo = useMemo(() => projetar(base, estado), [base, estado.kcal, estado.aguaMl, estado.treinoDias, estado.semanas]); // eslint-disable-line react-hooks/exhaustive-deps
  const hoje = useMemo(() => projetar(base, { semanas: 0 }), [base]);

  // tudo o que muda a cada quadro fica em refs: só o desenho é repintado
  const forma = useRef({ a: hoje.adiposidade, mu: hoje.musculo, inch: hoje.inchaco, calor: { ...hoje.calor } });
  const angulo = useRef(estado.giro);
  const arrasto = useRef<{ ativo: boolean; base: number }>({ ativo: false, base: 0 });
  const remoto = useRef<{ g: number; quando: number }>({ g: estado.giro, quando: 0 });
  const ultimoEnvio = useRef(0);
  const desenho = useRef<Desenho | null>(null);
  const props = useRef({ alvo, estado, editavel, aoGirar, aoMudar, base });
  props.current = { alvo, estado, editavel, aoGirar, aoMudar, base };

  useEffect(() => canalGiro.ouvir((g) => { remoto.current = { g, quando: Date.now() }; }), []);
  // ao entrar, parte do ângulo que a nutricionista já estava mostrando
  useEffect(() => { if (!arrasto.current.ativo) angulo.current = estado.giro; }, [ativo]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!ativo) return;
    let ultimo = Date.now();
    const t = setInterval(() => {
      const agora = Date.now();
      const dt = Math.min(agora - ultimo, 100);
      ultimo = agora;
      const p = props.current;
      // suaviza a forma e as cores até o cenário
      const f = forma.current;
      f.a = aproximar(f.a, p.alvo.adiposidade); f.mu = aproximar(f.mu, p.alvo.musculo); f.inch = aproximar(f.inch, p.alvo.inchaco);
      for (const r of IDS) f.calor[r] = aproximar(f.calor[r], p.alvo.calor[r]);
      // ângulo
      if (!arrasto.current.ativo) {
        if (p.editavel) {
          if (p.estado.auto) angulo.current = (angulo.current + dt * 0.014) % 360; // ≈ 14°/s
        } else if (agora - remoto.current.quando < 1500) {
          angulo.current += difAngulo(angulo.current, remoto.current.g) * 0.3;
        } else if (p.estado.auto) {
          angulo.current = (angulo.current + dt * 0.014) % 360;
        } else {
          angulo.current += difAngulo(angulo.current, p.estado.giro) * 0.2;
        }
      }
      if (p.editavel && agora - ultimoEnvio.current > 120) { ultimoEnvio.current = agora; p.aoGirar?.(angulo.current); }
      pintar((n) => (n + 1) % 1e6);
    }, 40);
    return () => clearInterval(t);
  }, [ativo]);

  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => props.current.editavel,
    onMoveShouldSetPanResponder: (_e, g) => props.current.editavel && Math.abs(g.dx) > Math.abs(g.dy),
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => { arrasto.current = { ativo: true, base: angulo.current }; },
    onPanResponderMove: (_e, g) => { angulo.current = (((arrasto.current.base - g.dx * 0.9) % 360) + 360) % 360; },
    onPanResponderRelease: (e, g) => {
      arrasto.current.ativo = false;
      const p = props.current;
      if (Math.abs(g.dx) < 6 && Math.abs(g.dy) < 6) {
        const r = desenho.current ? regiaoNoToque(desenho.current.caixas, e.nativeEvent.locationX, e.nativeEvent.locationY) : null;
        p.aoMudar?.({ regiao: r && r !== p.estado.regiao ? r : null });
      } else {
        p.aoMudar?.({ auto: false, giro: angulo.current });
      }
    },
    onPanResponderTerminate: () => { arrasto.current.ativo = false; },
  }), []);

  const escala = altura * 0.76;
  const baseY = altura * 0.87;
  const cx = largura / 2;
  const f = forma.current;
  const masc = base.masculino;
  const aneis = montarAneis({ adiposidade: f.a, musculo: f.mu, inchaco: f.inch, masculino: masc });
  const d = desenhar(aneis, angulo.current, escala, cx, baseY);
  desenho.current = d;
  const fantasma = estado.semanas > 0 ? desenhar(montarAneis({ adiposidade: hoje.adiposidade, musculo: hoje.musculo, inchaco: hoje.inchaco, masculino: masc }), angulo.current, escala, cx, baseY) : null;

  const agora = Date.now();
  const pulso = 0.5 + 0.5 * Math.sin(agora / 260);
  const varredura = 0.5 + 0.5 * Math.sin(agora / 1700);
  const yVarre = baseY - escala * (0.02 + 0.98 * varredura);

  // base giratória
  const raio = escala * 0.34;
  const ry = escala * 0.075;
  let ticks = "";
  for (let k = 0; k < 48; k++) {
    const a = ((k * 7.5 + angulo.current) * Math.PI) / 180;
    const len = k % 6 === 0 ? 1.12 : 1.05;
    ticks += `M${(cx + Math.cos(a) * raio).toFixed(1)} ${(baseY + Math.sin(a) * ry).toFixed(1)}L${(cx + Math.cos(a) * raio * len).toFixed(1)} ${(baseY + Math.sin(a) * ry * len).toFixed(1)}`;
  }

  const sel = estado.regiao ?? null;
  const marcadas = new Set<Regiao>(estado.marcas);
  const dehidratado = alvo.hidratacao < 0.7;
  const fundoOp = dehidratado ? 0.14 : 0.26;

  // rótulos das regiões apontadas, ao lado do corpo
  const rotulos: { r: Regiao; x: number; y: number; marcada: boolean }[] = [];
  const mostrar = new Set<Regiao>([...(sel ? [sel] : []), ...estado.marcas]);
  mostrar.forEach((r) => {
    const c = d.caixas[r];
    if (c.x1 < c.x0) return;
    rotulos.push({ r, x: Math.min(c.x1 + 10, largura - 96), y: (c.y0 + c.y1) / 2 - 10, marcada: marcadas.has(r) });
  });

  const dKg = alvo.deltaKg;
  const corDelta = Math.abs(dKg) < 0.05 ? HUD.suave : dKg < 0 ? HUD.verde : HUD.ambar;

  return (
    <View style={[s.caixa, { height: altura }]} onLayout={(e) => setLargura(e.nativeEvent.layout.width)} {...pan.panHandlers}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width={largura} height={altura}>
          {/* plataforma */}
          <Ellipse cx={cx} cy={baseY} rx={raio} ry={ry} stroke={HUD.ciano} strokeOpacity={0.5} strokeWidth={1.2} fill="rgba(34,211,238,0.06)" />
          <Ellipse cx={cx} cy={baseY} rx={raio * 0.7} ry={ry * 0.7} stroke={HUD.ciano} strokeOpacity={0.25} strokeWidth={1} fill="none" />
          <Path d={ticks} stroke={HUD.ciano} strokeOpacity={0.55} strokeWidth={1} />
          {/* o corpo de hoje, como fantasma, quando há projeção */}
          {fantasma && IDS.map((r) => <Path key={`g${r}`} d={fantasma.caminhos[r].frente} stroke="#FFFFFF" strokeOpacity={0.16} strokeWidth={1} fill="none" />)}
          {IDS.map((r) => {
            const cor = marcadas.has(r) ? HUD.ambar : corDoCalor(f.calor[r]);
            const forte = r === sel || marcadas.has(r);
            return (
              <React.Fragment key={r}>
                {forte && <Path d={d.caminhos[r].frente} stroke={r === sel ? "#FFFFFF" : cor} strokeOpacity={0.12 + 0.2 * pulso} strokeWidth={5} fill="none" strokeLinecap="round" />}
                <Path d={d.caminhos[r].fundo} stroke={cor} strokeOpacity={fundoOp} strokeWidth={1} fill="none" />
                <Path d={d.caminhos[r].frente} stroke={r === sel ? "#FFFFFF" : cor} strokeOpacity={dehidratado ? 0.65 : 0.95} strokeWidth={forte ? 1.7 : 1.1} fill="none" strokeLinecap="round" />
              </React.Fragment>
            );
          })}
          {/* varredura do scanner */}
          <Line x1={cx - escala * 0.26} x2={cx + escala * 0.26} y1={yVarre} y2={yVarre} stroke={HUD.ciano} strokeOpacity={0.55} strokeWidth={1.2} />
          <Line x1={cx - escala * 0.26} x2={cx + escala * 0.26} y1={yVarre} y2={yVarre} stroke={HUD.ciano} strokeOpacity={0.08} strokeWidth={5} />
        </Svg>
      </View>

      {rotulos.map((l) => (
        <View key={l.r} pointerEvents="none" style={[s.rotulo, { left: l.x, top: l.y }, l.marcada && { borderColor: HUD.ambar }]}>
          <Text style={[s.rotuloTxt, l.marcada && { color: HUD.ambar }]}>{l.marcada ? "◎ " : ""}{nomeDaRegiao(l.r)}</Text>
        </View>
      ))}

      {/* leituras */}
      <View pointerEvents="none" style={[s.lado, { left: 8 }]}>
        <Leitura rotulo="PESO" valor={`${kg(alvo.peso)} kg`} sub={estado.semanas > 0 ? sinal(dKg, " kg") : undefined} cor={corDelta} />
        <Leitura rotulo="IMC" valor={kg(alvo.imc)} sub={estado.semanas > 0 ? sinal(alvo.imc - hoje.imc, "") : undefined} cor={corDelta} />
      </View>
      <View pointerEvents="none" style={[s.lado, { right: 8, alignItems: "flex-end" }]}>
        <Leitura rotulo="GORDURA" valor={`${kg(alvo.gorduraPct)}%`} sub={estado.semanas > 0 ? sinal(alvo.deltaGordaKg, " kg") : undefined} cor={alvo.deltaGordaKg <= 0.05 ? HUD.verde : HUD.ambar} dir />
        <Leitura rotulo="ÁGUA NO CORPO" valor={`${kg(alvo.aguaCorpoL)} L`} sub={`${Math.round(alvo.aguaCorpoPct)}% do peso`} cor={dehidratado ? HUD.ambar : HUD.ciano} dir />
      </View>
      {editavel && <Text pointerEvents="none" style={s.dica}>arraste para girar · toque numa região</Text>}
    </View>
  );
}

function Leitura({ rotulo, valor, sub, cor, dir }: { rotulo: string; valor: string; sub?: string; cor: string; dir?: boolean }) {
  return (
    <View style={{ alignItems: dir ? "flex-end" : "flex-start" }}>
      <Text style={s.leRot}>{rotulo}</Text>
      <Text style={[s.leVal, { textShadowColor: cor }]}>{valor}</Text>
      {!!sub && <Text style={[s.leSub, { color: cor }]}>{sub}</Text>}
    </View>
  );
}

const s = StyleSheet.create({
  caixa: { width: "100%", borderRadius: 18, overflow: "hidden", backgroundColor: "rgba(4,22,20,0.7)", borderWidth: 1, borderColor: "rgba(34,211,238,0.22)" },
  lado: { position: "absolute", top: 8, gap: 8 },
  leRot: { color: HUD.suave, fontSize: 9, fontWeight: "800", letterSpacing: 1.2 },
  leVal: { color: HUD.texto, fontSize: 17, fontWeight: "800", textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 8 },
  leSub: { fontSize: 11, fontWeight: "800", marginTop: -1 },
  rotulo: { position: "absolute", paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10, backgroundColor: "rgba(3,19,15,0.88)", borderWidth: 1, borderColor: "rgba(255,255,255,0.5)" },
  rotuloTxt: { color: HUD.texto, fontSize: 11, fontWeight: "800" },
  dica: { position: "absolute", bottom: 5, alignSelf: "center", color: HUD.suave, fontSize: 10, letterSpacing: 0.4 },
});
