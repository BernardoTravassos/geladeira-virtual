import React from "react";
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, Rect, Stop } from "react-native-svg";

// Desenhos da geladeira cheia, usados pela abertura (components/Apresentacao.tsx).
// A grade é 100×100, a mesma proporção do quadro do mascote. O interior foi desenhado entre
// x 24–76 e y 24–92 e é ampliado de leve para o gabinete (x 22–78, y 22–92).
// Cores do mascote: gabinete branco, contorno escuro, puxador cinza e verde nos detalhes.

const CREME = "#FAF9F4";
const TRACO = "#2B2536";
const BRANCO = "#F4F1F7";
const VERDE = "#4CB82C";

type P = { x: number; y: number };
/** Cada alimento é desenhado "em pé" sobre o ponto (x, y): a base dele encosta na prateleira. */
const Em = ({ x, y, children }: P & { children: React.ReactNode }) => <G transform={`translate(${x} ${y})`}>{children}</G>;

const Sombra = ({ l }: { l: number }) => <Ellipse cx={0} cy={0} rx={l} ry={0.55} fill="#35505C" fillOpacity={0.18} />;

const Leite = (p: P) => (
  <Em {...p}><Sombra l={3} />
    <Path d="M-2.6 0 L-2.6 -7.2 L-1.4 -9.2 L1.4 -9.2 L2.6 -7.2 L2.6 0 Z" fill="#FFFFFF" stroke="#9CC3DA" strokeWidth={0.35} />
    <Rect x={-1.4} y={-10} width={2.8} height={1} rx={0.3} fill="#3C8DD0" />
    <Rect x={-2.6} y={-5.2} width={5.2} height={3} fill="#3C8DD0" />
    <Circle cx={0} cy={-3.7} r={0.9} fill="#FFFFFF" />
  </Em>
);

const Garrafa = ({ cor, tampa, ...p }: P & { cor: string; tampa: string }) => (
  <Em {...p}><Sombra l={2.4} />
    <Path d="M-2 -0.8 L-2 -6.2 C-2 -7.6 -0.8 -7.8 -0.8 -8.8 L0.8 -8.8 C0.8 -7.8 2 -7.6 2 -6.2 L2 -0.8 Q2 0 1.2 0 L-1.2 0 Q-2 0 -2 -0.8 Z" fill={cor} />
    <Rect x={-1} y={-10} width={2} height={1.3} rx={0.35} fill={tampa} />
    <Rect x={-2} y={-4.8} width={4} height={2.4} fill="#FFFFFF" fillOpacity={0.85} />
    <Line x1={-1.2} y1={-6.4} x2={-1.2} y2={-1} stroke="#FFFFFF" strokeOpacity={0.55} strokeWidth={0.5} />
  </Em>
);

const Iogurte = ({ cor, ...p }: P & { cor: string }) => (
  <Em {...p}><Sombra l={2} />
    <Path d="M-1.9 -3.8 L1.9 -3.8 L1.4 0 L-1.4 0 Z" fill="#FFFFFF" stroke="#C9D5DB" strokeWidth={0.25} />
    <Rect x={-2.1} y={-4.5} width={4.2} height={0.9} rx={0.4} fill={cor} />
    <Circle cx={0} cy={-1.9} r={0.9} fill={cor} />
  </Em>
);

const Pote = ({ cor, ...p }: P & { cor: string }) => (
  <Em {...p}><Sombra l={2.6} />
    <Rect x={-2.4} y={-5.6} width={4.8} height={5.6} rx={1.2} fill={cor} />
    <Rect x={-2} y={-6.8} width={4} height={1.5} rx={0.4} fill="#C8963E" />
    <Rect x={-1.7} y={-4} width={3.4} height={2.2} rx={0.4} fill={CREME} />
    <Line x1={-1.5} y1={-4.9} x2={-1.5} y2={-1} stroke="#FFFFFF" strokeOpacity={0.45} strokeWidth={0.45} />
  </Em>
);

const Queijo = (p: P) => (
  <Em {...p}><Sombra l={4} />
    <Path d="M-3.8 0 L-3.8 -2.8 L3.8 -5.4 L3.8 0 Z" fill="#FFC93C" />
    <Path d="M-3.8 -2.8 L3.8 -5.4 L3.8 -4.5 L-3.8 -2 Z" fill="#FFE08A" />
    <Circle cx={-1.4} cy={-1} r={0.65} fill="#E8A517" /><Circle cx={1.7} cy={-2.4} r={0.85} fill="#E8A517" /><Circle cx={2.2} cy={-0.8} r={0.4} fill="#E8A517" />
  </Em>
);

const Ovos = (p: P) => (
  <Em {...p}><Sombra l={4.6} />
    {[-2.9, 0, 2.9].map((x) => <Ellipse key={x} cx={x} cy={-2.8} rx={1.3} ry={1.7} fill="#F6DDBB" stroke="#D9B58A" strokeWidth={0.25} />)}
    <Path d="M-4.6 -2.4 L4.6 -2.4 L3.9 0 L-3.9 0 Z" fill="#B9C4A5" />
  </Em>
);

const Fruta = ({ cor, r = 2.2, ...p }: P & { cor: string; r?: number }) => (
  <Em {...p}><Sombra l={r} />
    <Circle cx={0} cy={-r} r={r} fill={cor} />
    <Ellipse cx={-r * 0.38} cy={-r * 1.45} rx={r * 0.26} ry={r * 0.18} fill="#FFFFFF" fillOpacity={0.6} />
    <Path d={`M0 ${-2 * r + 0.3} q0.1 -1 0.7 -1.4`} stroke="#6B4A2B" strokeWidth={0.4} fill="none" />
    <Path d={`M0.2 ${-2 * r - 0.1} q1.2 -1.1 2 -0.3 q-0.9 1 -2 0.3 Z`} fill="#3E8E5F" />
  </Em>
);

const Morango = (p: P) => (
  <Em {...p}><Sombra l={1.5} />
    <Path d="M0 0 C-1.4 -0.6 -2.1 -2 -1.7 -2.9 C-1.1 -3.8 1.1 -3.8 1.7 -2.9 C2.1 -2 1.4 -0.6 0 0 Z" fill="#E5383B" />
    <Path d="M-1.3 -3.2 L0 -4.4 L1.3 -3.2 L0 -2.8 Z" fill="#3E8E5F" />
    {[[-0.7, -2], [0.7, -2], [0, -1.1]].map(([x, y]) => <Circle key={`${x}${y}`} cx={x} cy={y} r={0.18} fill="#FFE08A" />)}
  </Em>
);

const Uvas = (p: P) => (
  <Em {...p}><Sombra l={2.2} />
    {[[-1.5, -3.4], [0, -3.7], [1.5, -3.4], [-0.8, -2.1], [0.8, -2.1], [0, -0.8]].map(([x, y]) => <Circle key={`${x}${y}`} cx={x} cy={y} r={0.95} fill="#7B4FB5" stroke="#5B3590" strokeWidth={0.2} />)}
    <Path d="M0 -4.4 q0.2 -0.9 1 -1.1" stroke="#6B4A2B" strokeWidth={0.4} fill="none" />
  </Em>
);

const Banana = (p: P) => (
  <Em {...p}><Sombra l={3.6} />
    <Path d="M-4 -3.2 C-2.6 -0.2 1.8 0.2 4 -2.6 C2 -1.6 -1.6 -1.8 -3.2 -3.8 Z" fill="#FFD43B" stroke="#D9A406" strokeWidth={0.3} />
    <Path d="M-3.2 -3.8 C-1.8 -2.4 1 -2.2 3.2 -3.8 C1.6 -3.1 -1 -3.2 -2.4 -4.6 Z" fill="#FFE066" />
  </Em>
);

const Melancia = (p: P) => (
  <Em {...p}><Sombra l={4} />
    <Path d="M-4.2 -3.8 A4.4 4.4 0 0 0 4.2 -3.8 Z" fill="#2E8B57" transform="translate(0 0.5)" />
    <Path d="M-3.6 -3.8 A3.7 3.7 0 0 0 3.6 -3.8 Z" fill="#FF5A5F" transform="translate(0 0.4)" />
    {[-1.8, 0, 1.8].map((x) => <Ellipse key={x} cx={x} cy={-2.2} rx={0.25} ry={0.4} fill="#3A1F1F" />)}
  </Em>
);

const Brocolis = (p: P) => (
  <Em {...p}>
    <Path d="M-0.9 0 L-0.7 -2.4 L0.7 -2.4 L0.9 0 Z" fill="#8FBF6A" />
    {[[-1.7, -2.9, 1.5], [1.7, -2.9, 1.5], [0, -3.9, 1.8]].map(([x, y, r]) => <Circle key={x} cx={x} cy={y} r={r} fill="#2F7D43" />)}
    <Circle cx={-0.5} cy={-4.4} r={0.6} fill="#4C9E5C" />
  </Em>
);

const Cenoura = ({ giro = 0, ...p }: P & { giro?: number }) => (
  <Em {...p}>
    <G transform={`rotate(${giro})`}>
      <Path d="M-3.8 -1.6 C-1 -3.4 2.2 -3 3 -1.8 C2.2 -0.6 -1 -0.6 -3.8 -1.6 Z" fill="#FF8A2A" />
      <Path d="M2.8 -1.9 L5 -3.2 M2.9 -1.7 L5.2 -1.6 M2.8 -1.5 L4.6 -0.4" stroke="#3E8E5F" strokeWidth={0.55} strokeLinecap="round" />
    </G>
  </Em>
);

const Alface = (p: P) => (
  <Em {...p}>
    <Circle cx={0} cy={-2.6} r={2.7} fill="#7BC55A" />
    <Path d="M-2.4 -2.4 C-1.4 -4.8 0 -3.4 0 -1 C0.2 -3.8 1.6 -4.6 2.4 -2.6" stroke="#C9EFA9" strokeWidth={0.55} fill="none" />
  </Em>
);

const Sorvete = (p: P) => (
  <Em {...p}><Sombra l={3.6} />
    <Path d="M-3.4 -5 L3.4 -5 L2.8 0 L-2.8 0 Z" fill="#FF8FA3" />
    <Rect x={-3.7} y={-6.2} width={7.4} height={1.5} rx={0.6} fill="#E5607C" />
    <Circle cx={0} cy={-2.5} r={1.4} fill={CREME} />
  </Em>
);

const Caixa = ({ cor, ...p }: P & { cor: string }) => (
  <Em {...p}><Sombra l={4} />
    <Rect x={-3.8} y={-7.6} width={7.6} height={7.6} rx={0.8} fill={cor} />
    <Rect x={-2.8} y={-6.4} width={5.6} height={2} rx={0.5} fill={CREME} />
    {[-1.6, 0.2, 1.8].map((x) => <Circle key={x} cx={x} cy={-2.4} r={0.9} fill="#8FD14F" />)}
  </Em>
);

const Gelo = (p: P) => (
  <Em {...p}>
    {[[-4.2, -3], [-1.2, -3.4], [-2.7, -5.8], [1.6, -2.9]].map(([x, y]) => (
      <G key={`${x}${y}`}>
        <Rect x={x} y={y} width={2.8} height={2.8} rx={0.6} fill="#E6F7FF" stroke="#8CCBEA" strokeWidth={0.3} />
        <Line x1={x + 0.6} y1={y + 0.7} x2={x + 1.4} y2={y + 0.7} stroke="#FFFFFF" strokeWidth={0.45} />
      </G>
    ))}
  </Em>
);

/** Prateleira de vidro: uma lâmina clara com a borda da frente em destaque. */
const Prateleira = ({ y }: { y: number }) => (
  <G>
    <Rect x={27.5} y={y} width={45} height={1.3} fill="#BFE6F7" fillOpacity={0.85} />
    <Line x1={27.5} y1={y + 1.3} x2={72.5} y2={y + 1.3} stroke="#7FBBD6" strokeWidth={0.4} />
  </G>
);

/** Pernas escuras e tênis verdes, como no mascote. */
const Pes = () => (
  <G>
    {[37, 63].map((x) => (
      <G key={x}>
        <Rect x={x - 3.5} y={88} width={7} height={7} rx={2} fill={TRACO} />
        <Path d={`M${x - 8} 98 C${x - 8} 93.5 ${x - 4} 92 ${x} 92 C${x + 4} 92 ${x + 8} 93.5 ${x + 8} 98 Z`} fill={VERDE} stroke={TRACO} strokeWidth={0.9} />
        <Rect x={x - 8.3} y={97} width={16.6} height={2.4} rx={1.2} fill="#FFFFFF" stroke={TRACO} strokeWidth={0.7} />
        <Path d={`M${x - 2.5} 94 l5 0 M${x - 3} 95.4 l6 0`} stroke="#FFFFFF" strokeWidth={0.7} strokeLinecap="round" />
      </G>
    ))}
  </G>
);

export function InteriorGeladeira({ tamanho }: { tamanho: number }) {
  return (
    <Svg width={tamanho} height={tamanho} viewBox="0 0 100 100">
      <Pes />
      <G transform="translate(50 92) scale(1.077 1.029) translate(-50 -92)">
      <Rect x={24} y={24} width={52} height={68} rx={16} fill={BRANCO} stroke={TRACO} strokeWidth={2.2} />
      <Rect x={26.5} y={26.5} width={47} height={63} rx={9.5} fill="#EAF8FF" stroke="#B5D9EA" strokeWidth={0.6} />

      {/* Congelador */}
      <Path d="M27.5 44 L27.5 36 Q27.5 27.5 36 27.5 L64 27.5 Q72.5 27.5 72.5 36 L72.5 44 Z" fill="#CDEBFA" />
      <Rect x={43} y={28.2} width={14} height={1.4} rx={0.7} fill="#FFFFFF" />
      <Sorvete x={35} y={43.4} />
      <Caixa x={45.5} y={43.4} cor="#3E8E5F" />
      <Caixa x={54.5} y={43.4} cor="#3C8DD0" />
      <Gelo x={65.5} y={43.4} />
      <Rect x={26.5} y={43.6} width={47} height={2.6} fill={CREME} stroke="#B5D9EA" strokeWidth={0.4} />

      {/* Luz da geladeira */}
      <Ellipse cx={50} cy={49} rx={17} ry={4} fill="#FFF3B8" fillOpacity={0.75} />
      <Rect x={45} y={46.4} width={10} height={1.1} rx={0.55} fill="#FFE27A" />

      {/* Bebidas e iogurtes */}
      <Leite x={32.5} y={57.6} />
      <Garrafa x={38.5} y={57.6} cor="#FFA62B" tampa="#2E7D32" />
      <Garrafa x={43.5} y={57.6} cor="#8FD3F4" tampa="#1C86C6" />
      <Garrafa x={48.5} y={57.6} cor="#C0392B" tampa="#7D1F16" />
      <Iogurte x={55} y={57.6} cor="#FF7A9A" />
      <Iogurte x={60} y={57.6} cor="#7B4FB5" />
      <Pote x={67.5} y={57.6} cor="#C0392B" />
      <Prateleira y={57.6} />

      {/* Queijo, ovos, geleia e melancia */}
      <Queijo x={33} y={68.4} />
      <Ovos x={43.5} y={68.4} />
      <Pote x={52.5} y={68.4} cor="#E89B2C" />
      <Fruta x={58.5} y={68.4} cor="#E5383B" r={2} />
      <Melancia x={66.5} y={68.4} />
      <Prateleira y={68.4} />

      {/* Frutas */}
      <Fruta x={31.5} y={77.4} cor="#D7263D" />
      <Fruta x={36.5} y={77.4} cor="#8DBF3F" />
      <Fruta x={41.6} y={77.4} cor="#FF9F1C" />
      <Banana x={49.5} y={77.4} />
      <Morango x={56.5} y={77.4} />
      <Morango x={60} y={77.4} />
      <Uvas x={66.5} y={77.4} />
      <Prateleira y={77.4} />

      {/* Gavetas de verduras */}
      <Alface x={32.8} y={87} />
      <Brocolis x={39} y={87.2} />
      <Cenoura x={45.5} y={86.6} giro={-14} />
      <Cenoura x={55.5} y={86} giro={-8} />
      <Cenoura x={56.5} y={87.6} giro={4} />
      <Fruta x={63.5} y={87.2} cor="#E5383B" r={1.9} />
      <Fruta x={68} y={87.2} cor="#6A9F3A" r={1.9} />
      {[28.5, 50.8].map((x) => (
        <G key={x}>
          <Rect x={x} y={80.6} width={20.7} height={7.8} rx={2} fill="#BFE6F7" fillOpacity={0.3} stroke="#7FBBD6" strokeWidth={0.5} />
          <Rect x={x + 6.4} y={81.6} width={8} height={1} rx={0.5} fill="#7FBBD6" />
        </G>
      ))}
      </G>
    </Svg>
  );
}

/** Frente da porta, com o rosto do mascote. */
export function PortaFrente({ largura, altura }: { largura: number; altura: number }) {
  return (
    <Svg width={largura} height={altura} viewBox="22 22 56 70" preserveAspectRatio="none">
      <Defs>
        <LinearGradient id="porta" x1="0" y1="0" x2="1" y2="0.35">
          <Stop offset="0" stopColor="#CFC9E6" />
          <Stop offset="0.16" stopColor="#FFFFFF" />
          <Stop offset="0.75" stopColor="#F4F1F7" />
          <Stop offset="1" stopColor="#D9D3E2" />
        </LinearGradient>
      </Defs>
      <Rect x={22.6} y={22.6} width={54.8} height={68.8} rx={12} fill="url(#porta)" stroke={TRACO} strokeWidth={1.6} />
      <Path d="M23 58 Q50 61.5 77 58" stroke={TRACO} strokeWidth={1.3} fill="none" />
      <Rect x={28} y={42} width={3.2} height={13} rx={1.6} fill="#8A8496" stroke={TRACO} strokeWidth={0.7} />
      <Rect x={28} y={63} width={3.2} height={17} rx={1.6} fill="#8A8496" stroke={TRACO} strokeWidth={0.7} />
      {/* Rosto */}
      <Path d="M36.5 32.5 Q41 28.8 45.5 31.5 M56.5 31.5 Q61 28.8 65.5 32.5" stroke="#1B1620" strokeWidth={1.7} strokeLinecap="round" fill="none" />
      {[41.5, 60.5].map((x) => (
        <G key={x}>
          <Ellipse cx={x} cy={40} rx={4.4} ry={5.4} fill="#2A1710" />
          <Circle cx={x + 1.4} cy={37.8} r={1.7} fill="#FFFFFF" />
          <Circle cx={x - 1.4} cy={42.4} r={0.7} fill="#FFFFFF" />
        </G>
      ))}
      <Ellipse cx={35.8} cy={47.5} rx={4} ry={2.4} fill="#FF8A8A" fillOpacity={0.45} />
      <Ellipse cx={66.5} cy={47.5} rx={4} ry={2.4} fill="#FF8A8A" fillOpacity={0.45} />
      <Path d="M43.5 46.5 Q51 49 58.5 46.5 Q57.5 55.5 51 55.5 Q44.5 55.5 43.5 46.5 Z" fill="#4A1018" stroke="#1B1620" strokeWidth={0.9} strokeLinejoin="round" />
      <Path d="M46.5 53 Q51 49.5 55.5 53 Q51 57 46.5 53 Z" fill="#F2555F" />
      {/* Folhinha na porta */}
      <Path d="M60.5 74 C60.5 67 64 64.5 70.5 64.5 C71 71 67 75.5 60.5 74 Z" fill={VERDE} stroke="#1F7220" strokeWidth={0.6} />
      <Path d="M60 75.5 Q64 71 68 67.5" stroke="#E9FFC9" strokeWidth={0.7} fill="none" strokeLinecap="round" />
    </Svg>
  );
}

/**
 * Lado de dentro da porta, com os porta-garrafas. Aparece quando a porta passa de 90°, e a essa
 * altura o quadro está espelhado — por isso o desenho é feito ao contrário.
 */
export function PortaDentro({ largura, altura }: { largura: number; altura: number }) {
  return (
    <Svg width={largura} height={altura} viewBox="24 24 52 68">
      <Rect x={24} y={24} width={52} height={68} rx={12} fill={CREME} stroke="#B5D9EA" strokeWidth={0.8} />
      <Rect x={28} y={28} width={44} height={60} rx={8} fill="#EAF8FF" />
      <G>
        {[35, 45, 55, 65].map((x, i) => <Pote key={x} x={x} y={43} cor={["#3C8DD0", "#FF7A9A", "#E89B2C", "#3E8E5F"][i]} />)}
        <Garrafa x={35} y={63} cor="#8FD3F4" tampa="#1C86C6" />
        <Garrafa x={43} y={63} cor="#6A9F3A" tampa="#33561B" />
        <Pote x={53} y={63} cor="#E89B2C" />
        <Pote x={63} y={63} cor="#7B4FB5" />
        <Leite x={36} y={82} />
        <Garrafa x={45} y={82} cor="#FFA62B" tampa="#2E7D32" />
        <Garrafa x={53} y={82} cor="#C0392B" tampa="#7D1F16" />
        <Garrafa x={62} y={82} cor="#8FD3F4" tampa="#1C86C6" />
      </G>
      {[41.6, 61, 80].map((y) => <Rect key={y} x={29} y={y} width={42} height={5} rx={1.6} fill="#BFE6F7" fillOpacity={0.75} stroke="#7FBBD6" strokeWidth={0.5} />)}
    </Svg>
  );
}
