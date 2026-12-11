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
  /** Degradê do fundo das telas (de cima para baixo). */
  fundo: readonly [string, string, string];
  /** Cartões de "vidro": fundo translúcido, borda e sombra. */
  cartao: string;
  cartaoBorda: string;
  cartaoSombra: string;
  /** Anel e barras de progresso. */
  anel: readonly [string, string];
  /** Cabeçalho colorido das telas (texto sempre branco). */
  cabecalho: readonly [string, string, string];
  /** Botão principal de ação (foto da geladeira). */
  acao: readonly [string, string, string];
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
  fundo: ["#CFF3E4", "#EAF9F3", "#F7FCFA"],
  cartao: "rgba(255,255,255,0.80)",
  cartaoBorda: "rgba(12,140,100,0.16)",
  cartaoSombra: "0px 8px 24px rgba(8,100,72,0.10)",
  anel: ["#0891B2", "#10B981"],
  cabecalho: ["#0A9E6B", "#0E9F8E", "#1289B8"],
  acao: ["#FF9F45", "#FA7416", "#E85D04"],
};

// Modo noturno: fundo verde-grafite (não preto puro, que cansa mais e "vibra"),
// verdes mais claros para texto e ícones (o verde-floresta sumiria no escuro) e
// fundos suaves translúcidos no lugar dos pastéis.
export const coresEscuras: Cores = {
  primary: "#3DDC97",
  primaryLight: "#5CE8AE",
  accent: "#FF7F70",
  background: "#03110F",
  surface: "#0C1F1C",
  textPrimary: "#F2F8F6",
  textSecondary: "#9CB3AC",
  border: "#1F3D37",
  botao: "#0FA874",
  textoSobreMarca: "#FFFFFF",
  verdeSuave: "#103029",
  sucessoFundo: "#173A2B",
  sucessoTexto: "#7EE0B5",
  avisoFundo: "#3B3018",
  avisoTexto: "#F2CB80",
  erroFundo: "#3D1F1D",
  erroTexto: "#FF8F85",
  erroBorda: "#6B2F2B",
  fundoSuave: "#172B27",
  trilha: "#1F3D37",
  eixo: "#2B4D46",
  aguaFundo: "#14232B",
  aguaBorda: "#285064",
  aguaChip: "#1B3340",
  barraTeclado: "#1F2A24",
  fundo: ["#0B3B30", "#06201C", "#03110F"],
  cartao: "rgba(190,255,232,0.06)",
  cartaoBorda: "rgba(190,255,232,0.18)",
  cartaoSombra: "0px 8px 24px rgba(0,0,0,0.28)",
  anel: ["#22D3EE", "#34F5A6"],
  cabecalho: ["#11503F", "#0B3530", "#0A2A35"],
  acao: ["#7A2E0C", "#C2510F", "#F07A1E"],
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

/** Estilo de cartão de "vidro" do modo atual. */
export const vidro = (c: Cores) => ({
  backgroundColor: c.cartao,
  borderWidth: 1,
  borderColor: c.cartaoBorda,
  boxShadow: c.cartaoSombra,
});

export const LARANJA = "#FF8A2A";
