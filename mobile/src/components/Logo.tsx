import React from "react";
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from "react-native-svg";

export type HumorLogo = "feliz" | "triste" | "sede" | "festa" | "segredo";

type Props = {
  tamanho?: number;
  /** "tudo" desenha o personagem; "corpo"/"folha" desenham só uma parte, para animar separadas. */
  parte?: "tudo" | "corpo" | "folha";
  /** Expressão. "segredo" fecha os olhos (usada quando a pessoa digita a senha). */
  humor?: HumorLogo;
  /** Recorte do desenho, para quem precisa de outro enquadramento (imagens do widget). */
  recorte?: string;
  largura?: number;
};

// Cores fixas, iguais no modo claro e no escuro.
export const TRACO = "#10402B";
const CREME = "#FFF9EC";
const LARANJA = "#FF7A45";

/**
 * Mascote e símbolo do app: uma geladeirinha com cara de personagem de jogo, com folhas no topo.
 * Desenhado em SVG (grade 100×100; o corpo vai de x 22 a 78 e de y 22 a 92), nítido em qualquer
 * tamanho. Os ícones do app e as imagens do widget saem DESTE arquivo: depois de mexer aqui, rode
 * `node scripts/gerar-imagens.js`.
 */
export default function Logo({ tamanho = 120, parte = "tudo", humor = "feliz", recorte = "0 0 100 100", largura }: Props) {
  return (
    <Svg width={largura ?? tamanho} height={tamanho} viewBox={recorte}>
      {parte !== "folha" && <Corpo humor={humor} />}
      {parte !== "corpo" && <Folhas murchas={humor === "triste" || humor === "sede"} />}
    </Svg>
  );
}

/** O corpo "chato" (sem pés nem rosto), reaproveitado pela porta da abertura. */
export function Gabinete() {
  return (
    <G>
      <Defs>
        <LinearGradient id="corpo" x1="0" y1="0" x2="0.35" y2="1">
          <Stop offset="0" stopColor="#C9FFE0" />
          <Stop offset="0.45" stopColor="#74E6A8" />
          <Stop offset="1" stopColor="#2FB673" />
        </LinearGradient>
      </Defs>
      <Rect x={22} y={22} width={56} height={70} rx={18} fill="url(#corpo)" />
      {/* Sombra do lado direito e brilho do lado esquerdo dão volume */}
      <Path d="M66 22.5 C74 24 78 30 78 40 L78 74 C78 85 71 92 60 92 L58 92 C67 89 70 82 70 72 Z" fill="#14804D" fillOpacity={0.28} />
      <Path d="M27.5 39 C27 30 32 26.5 39 26" stroke="#FFFFFF" strokeWidth={3.4} strokeLinecap="round" fill="none" strokeOpacity={0.85} />
      <Circle cx={27.6} cy={50.5} r={1.6} fill="#FFFFFF" fillOpacity={0.8} />
      <Path d="M23 44 Q50 48.5 77 44" stroke={TRACO} strokeWidth={2.4} fill="none" />
      <Path d="M23.5 46.6 Q50 51 76.5 46.6" stroke="#FFFFFF" strokeOpacity={0.5} strokeWidth={1.2} fill="none" />
      {/* Puxadores */}
      <Rect x={66.5} y={29} width={5.5} height={11} rx={2.75} fill={CREME} stroke={TRACO} strokeWidth={1.6} />
      <Rect x={68} y={51} width={5.5} height={15} rx={2.75} fill={CREME} stroke={TRACO} strokeWidth={1.6} />
      <Rect x={22} y={22} width={56} height={70} rx={18} fill="none" stroke={TRACO} strokeWidth={2.8} />
    </G>
  );
}

export function Rosto({ humor = "feliz" }: { humor?: HumorLogo }) {
  const olhosFechados = humor === "festa" || humor === "segredo";
  const paraBaixo = humor === "triste" ? 2.6 : humor === "sede" ? 1.4 : 0;
  return (
    <G>
      {olhosFechados ? (
        [37.5, 57.5].map((x) => (
          <Path
            key={x}
            d={humor === "festa" ? `M${x - 6.5} 64 Q${x} 54 ${x + 6.5} 64` : `M${x - 6.5} 60 Q${x} 67 ${x + 6.5} 60`}
            stroke={TRACO} strokeWidth={3.4} strokeLinecap="round" fill="none"
          />
        ))
      ) : (
        [37.5, 57.5].map((x) => (
          <G key={x}>
            <Ellipse cx={x} cy={61} rx={8.2} ry={9.4} fill="#FFFFFF" stroke={TRACO} strokeWidth={1.8} />
            <Circle cx={x + 0.6} cy={62 + paraBaixo} r={humor === "triste" ? 6 : 5.4} fill="#12251B" />
            <Circle cx={x + 2.6} cy={59.4 + paraBaixo} r={2.1} fill="#FFFFFF" />
            <Circle cx={x - 1.6} cy={64.6 + paraBaixo} r={1} fill="#FFFFFF" />
          </G>
        ))
      )}
      <Ellipse cx={30.5} cy={72.5} rx={4.4} ry={2.8} fill={LARANJA} fillOpacity={0.55} />
      <Ellipse cx={64.5} cy={72.5} rx={4.4} ry={2.8} fill={LARANJA} fillOpacity={0.55} />

      {humor === "feliz" && (
        <G>
          <Path d="M40.5 73 Q47.5 75.5 54.5 73 Q53.5 84 47.5 84 Q41.5 84 40.5 73 Z" fill="#4A1420" stroke={TRACO} strokeWidth={1.8} strokeLinejoin="round" />
          <Path d="M43.5 80.6 Q47.5 77 51.5 80.6 Q47.5 84.6 43.5 80.6 Z" fill="#FF7A7A" />
        </G>
      )}
      {humor === "festa" && (
        <G>
          <Path d="M37.5 71 Q47.5 74 57.5 71 Q56 87 47.5 87 Q39 87 37.5 71 Z" fill="#4A1420" stroke={TRACO} strokeWidth={1.8} strokeLinejoin="round" />
          <Path d="M41.5 82.4 Q47.5 76 53.5 82.4 Q47.5 88 41.5 82.4 Z" fill="#FF7A7A" />
          {[[12, 30, "#FFD23F"], [86, 24, "#5BD1FF"], [90, 58, "#FFD23F"], [9, 62, "#5BD1FF"], [18, 12, LARANJA], [84, 8, "#FF6FA5"]].map(([x, y, c]) => (
            <Rect key={`${x}${y}`} x={x as number} y={y as number} width={4.6} height={4.6} rx={1.2} fill={c as string} transform={`rotate(28 ${x} ${y})`} />
          ))}
        </G>
      )}
      {humor === "segredo" && <Path d="M43 76 Q47.5 79.5 52 76" stroke={TRACO} strokeWidth={2.8} strokeLinecap="round" fill="none" />}
      {humor === "triste" && (
        <G>
          <Path d="M29.5 51.5 L41 48.5 M65.5 51.5 L54 48.5" stroke={TRACO} strokeWidth={2.4} strokeLinecap="round" />
          <Path d="M41.5 81 Q47.5 73.5 53.5 81" stroke={TRACO} strokeWidth={3} strokeLinecap="round" fill="none" />
          <Path d="M30 68 C33.5 73 35 75.5 35 78 A4.6 4.6 0 0 1 25.8 78 C25.8 75.5 27 73 30 68 Z" fill="#7FD8FF" stroke={TRACO} strokeWidth={1.2} />
        </G>
      )}
      {humor === "sede" && (
        <G>
          <Ellipse cx={47.5} cy={77} rx={6.4} ry={4.4} fill="#4A1420" stroke={TRACO} strokeWidth={1.8} />
          <Path d="M43.5 78.5 Q47.5 90 51.5 78.5 Z" fill="#FF7A7A" stroke={TRACO} strokeWidth={1.4} strokeLinejoin="round" />
          <Path d="M82 33 C87 40 89 43 89 46.5 A6.5 6.5 0 0 1 76 46.5 C76 43 78 40 82 33 Z" fill="#BDEBFF" stroke={TRACO} strokeWidth={1.6} />
        </G>
      )}
    </G>
  );
}

function Corpo({ humor }: { humor: HumorLogo }) {
  return (
    <G>
      <Ellipse cx={50} cy={96} rx={28} ry={3} fill="#000000" fillOpacity={0.18} />
      <Rect x={30} y={87} width={13} height={9} rx={4} fill={TRACO} />
      <Rect x={57} y={87} width={13} height={9} rx={4} fill={TRACO} />
      <Gabinete />
      <Rosto humor={humor} />
    </G>
  );
}

function Folhas({ murchas }: { murchas: boolean }) {
  // Murchas: as duas folhas caem para os lados.
  return (
    <G transform={murchas ? "translate(0 4)" : undefined}>
      <Path
        d={murchas ? "M48 21 C40 13 30 15 25 27 C35 31 45 28 48 21 Z" : "M48 22 C38 22 30 16 29 6 C40 5 48 11 48 22 Z"}
        fill={murchas ? "#8FAE62" : "#4FCB6B"} stroke={TRACO} strokeWidth={2.4} strokeLinejoin="round"
      />
      <Path
        d={murchas ? "M50 21 C55 8 70 9 80 24 C68 31 55 29 50 21 Z" : "M49 22 C46 7 60 0 76 2.5 C76 17 64 26 49 22 Z"}
        fill={murchas ? "#E39A6B" : LARANJA} stroke={TRACO} strokeWidth={2.4} strokeLinejoin="round"
      />
      <Path d={murchas ? "M54 20 Q64 17 73 22" : "M53 19 Q60 10 69 7"} stroke="#FFE3D2" strokeWidth={2} strokeLinecap="round" fill="none" />
    </G>
  );
}
