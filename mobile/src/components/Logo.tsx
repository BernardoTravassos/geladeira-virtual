import React from "react";
import { Image, type ImageSourcePropType } from "react-native";

export type HumorLogo = "feliz" | "triste" | "sede" | "festa" | "segredo";

// Todas as imagens têm o mesmo quadro quadrado (800×800): os pés no mesmo chão e a cabeça
// na mesma altura, então trocar de expressão não faz o personagem pular.
const POSES: Record<HumorLogo, ImageSourcePropType> = {
  feliz: require("../../assets/mascote/feliz.png"),
  triste: require("../../assets/mascote/triste.png"),
  sede: require("../../assets/mascote/sede.png"),
  festa: require("../../assets/mascote/festa.png"),
  segredo: require("../../assets/mascote/segredo.png"),
};
// A pose "feliz" separada em corpo e folha, para a folha animar sozinha.
const CORPO: ImageSourcePropType = require("../../assets/mascote/corpo.png");
const FOLHA: ImageSourcePropType = require("../../assets/mascote/folha.png");

/** Meio das folhas e pé do cabinho dentro do quadro, para girar a folha em torno dela mesma. */
export const CENTRO_DA_FOLHA = "50.6% 16%";
export const PE_DA_FOLHA = "50% 24.3%";

type Props = {
  tamanho?: number;
  /** "tudo" mostra o personagem; "corpo"/"folha" mostram só uma parte, para animar separadas. */
  parte?: "tudo" | "corpo" | "folha";
  /** Expressão. "segredo" são os olhos fechados (usada quando a pessoa digita a senha). */
  humor?: HumorLogo;
};

/**
 * Mascote e símbolo do app: a geladeirinha 3D com duas folhas na cabeça (imagens em
 * assets/mascote). Os ícones e as imagens do widget saem das mesmas imagens: depois de
 * trocar alguma, rode `node scripts/gerar-imagens.js`.
 */
export default function Logo({ tamanho = 120, parte = "tudo", humor = "feliz" }: Props) {
  return (
    <Image
      source={parte === "corpo" ? CORPO : parte === "folha" ? FOLHA : POSES[humor]}
      style={{ width: tamanho, height: tamanho }}
      resizeMode="contain"
      fadeDuration={0} // no Android, evita a imagem "surgir" no meio das animações
      accessibilityIgnoresInvertColors
    />
  );
}
