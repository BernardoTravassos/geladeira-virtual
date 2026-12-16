import React from "react";
import Svg, { Circle, G, Path, Rect } from "react-native-svg";

/** Prancheta com canetinha, desenhada para o balão do profissional (traço branco sobre o verde). */
export default function IconePrancheta({ tamanho = 34 }: { tamanho?: number }) {
  return (
    <Svg width={tamanho} height={tamanho} viewBox="0 0 48 48">
      {/* folha na prancheta */}
      <Rect x="7" y="8" width="28" height="35" rx="6" fill="#FFFFFF" />
      {/* presilha com o furinho */}
      <Path d="M15 8.5c0-1.4 1.1-2.5 2.5-2.5h.6a3 3 0 0 1 5.8 0h.6c1.4 0 2.5 1.1 2.5 2.5V12a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 15 12z" fill="#B9F0D8" stroke="#0B7A52" strokeWidth="1.4" />
      <Circle cx="21" cy="7.6" r="1.1" fill="#0B7A52" />
      {/* anotações */}
      <Path d="M13 21h14M13 27.5h10M13 34h6" stroke="#0B9E6A" strokeWidth="2.6" strokeLinecap="round" fill="none" />
      {/* canetinha inclinada, com contorno para destacar da folha */}
      <G transform="rotate(42 34 30)">
        <Path d="M30.5 16a3.5 3.5 0 0 1 7 0v21L34 45l-3.5-8z" fill="#FFB547" stroke="#0B7A52" strokeWidth="1.8" strokeLinejoin="round" />
        <Path d="M30.5 19.5h7" stroke="#0B7A52" strokeWidth="1.8" />
        <Path d="M32 40.4h4L34 45z" fill="#0B3D2A" />
      </G>
    </Svg>
  );
}
