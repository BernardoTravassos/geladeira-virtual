// Paleta baseada no conceito visual do logo (verde = saúde/frescor).
// Há duas versões: clara e escura. As telas NÃO importam `colors` direto: usam
// useCores() (theme/tema.tsx), que devolve a paleta do modo atual.

export type Cores = {
  primary: string;
  primaryLight: string;
  accent: string;
  background: string;
  surface: string;
  textPrimary: string;
  textSecondary: string;
  border: string;
  /** Fundo de botões principais (com texto `textoSobreMarca`). */
  botao: string;
  /** Texto sobre botões e áreas na cor da marca. */
  textoSobreMarca: string;
  verdeSuave: string;
  sucessoFundo: string;
  sucessoTexto: string;
  avisoFundo: string;
  avisoTexto: string;
  erroFundo: string;
  erroTexto: string;
  erroBorda: string;
  fundoSuave: string;
  trilha: string;
  eixo: string;
  aguaFundo: string;
  aguaBorda: string;
  aguaChip: string;
  barraTeclado: string;
};

export const coresClaras: Cores = {
  primary: "#0A9E6B",      // verde-esmeralda vivo
  primaryLight: "#19C98B", // verde-menta de apoio
  accent: "#FF6B5B",       // coral vibrante: CTAs e destaques
  background: "#F3FBF8",   // branco com um toque de menta
  surface: "#FFFFFF",      // cards, folhas de conteúdo
  textPrimary: "#10241C",
  textSecondary: "#5C7268",
  border: "#E2F1EA",
  botao: "#0A9E6B",
  textoSobreMarca: "#FFFFFF",
  verdeSuave: "#DDF7EC",
  sucessoFundo: "#E3F6EE",
  sucessoTexto: "#1E5E34",
  avisoFundo: "#FFF4DC",
  avisoTexto: "#6B4500",
  erroFundo: "#FDECEA",
  erroTexto: "#C0392B",
  erroBorda: "#F0C4BF",
  fundoSuave: "#E9F5F0",
  trilha: "#DDEFE7",
  eixo: "#CBE3D8",
  aguaFundo: "#F2F9FD",
  aguaBorda: "#BFE2F6",
  aguaChip: "#EAF5FC",
  barraTeclado: "#F2F2F2",
};

// Modo noturno: fundo verde-grafite (não preto puro, que cansa mais e "vibra"),
// verdes mais claros para texto e ícones (o verde-floresta sumiria no escuro) e
// fundos suaves translúcidos no lugar dos pastéis.
export const coresEscuras: Cores = {
  primary: "#3DDC97",
  primaryLight: "#5CE8AE",
  accent: "#FF7F70",
  background: "#0A1311",
  surface: "#14201C",
  textPrimary: "#EEF3EE",
  textSecondary: "#9DB1A5",
  border: "#2A3A31",
  botao: "#0FA874",
  textoSobreMarca: "#FFFFFF",
  verdeSuave: "#1F3629",
  sucessoFundo: "#173A2B",
  sucessoTexto: "#7EE0B5",
  avisoFundo: "#3B3018",
  avisoTexto: "#F2CB80",
  erroFundo: "#3D1F1D",
  erroTexto: "#FF8F85",
  erroBorda: "#6B2F2B",
  fundoSuave: "#202C25",
  trilha: "#2A3A31",
  eixo: "#34463B",
  aguaFundo: "#14232B",
  aguaBorda: "#285064",
  aguaChip: "#1B3340",
  barraTeclado: "#1F2A24",
};

/** Paleta clara, para código fora de componentes. Em telas, use useCores(). */
export const colors = coresClaras;

// Sombra suave e colorida, para os cartões "flutuarem" sobre o fundo.
export const sombra = {
  shadowColor: "#0A9E6B",
  shadowOpacity: 0.14,
  shadowRadius: 18,
  shadowOffset: { width: 0, height: 8 },
  elevation: 4,
} as const;

// Degradês vivos: verde-esmeralda → turquesa → azul para o topo, coral → rosa para a ação principal.
export const degrade = {
  hero: ["#0A9E6B", "#12B5A0", "#1AA3D9"] as const,
  acento: ["#FF9A5A", "#FF5C7A"] as const,
  roxo: ["#8B5CF6", "#D946EF"] as const,
  sol: ["#FFC83D", "#FF8A3D"] as const,
  agua: ["#38BDF8", "#6366F1"] as const,
};
