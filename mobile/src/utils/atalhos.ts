import AsyncStorage from "@react-native-async-storage/async-storage";

/** Atalhos que a pessoa pode pôr na tela inicial. `acao` é resolvida pela Home. */
export type IdAtalho =
  | "proxima-refeicao" | "foto-prato" | "agua" | "geladeira" | "treino" | "historico"
  | "receitas" | "recompensas" | "lembretes" | "smartwatch" | "nutricionista" | "nutricionistas" | "perfil";

export type DefAtalho = {
  id: IdAtalho;
  rotulo: string;
  icone: string;
  /** "mc" = MaterialCommunityIcons; o padrão é Feather. */
  familia?: "mc";
  cor: string;
  descricao: string;
};

export const CATALOGO: DefAtalho[] = [
  { id: "proxima-refeicao", rotulo: "Registrar", icone: "edit-3", cor: "#2E8B57", descricao: "Registrar a próxima refeição pendente" },
  { id: "foto-prato", rotulo: "Foto do prato", icone: "aperture", cor: "#D6455D", descricao: "Fotografar o prato da próxima refeição" },
  { id: "agua", rotulo: "+ Água", icone: "droplet", cor: "#35A7E8", descricao: "Somar um copo (200 ml) de água" },
  { id: "geladeira", rotulo: "Geladeira", icone: "camera", cor: "#E85D04", descricao: "Foto da geladeira para gerar o cardápio" },
  { id: "treino", rotulo: "Treino", icone: "dumbbell", familia: "mc", cor: "#7650C2", descricao: "Treinos e atividade do dia" },
  { id: "historico", rotulo: "Histórico", icone: "bar-chart-2", cor: "#3F63B8", descricao: "Evolução por semana e mês" },
  { id: "receitas", rotulo: "Receitas", icone: "book-open", cor: "#D98324", descricao: "Receitas para a sua rotina" },
  { id: "recompensas", rotulo: "Recompensas", icone: "gift", cor: "#C2477F", descricao: "Seus pontos e prêmios" },
  { id: "lembretes", rotulo: "Lembretes", icone: "bell", cor: "#0E9F8E", descricao: "Avisos de refeição e água" },
  { id: "smartwatch", rotulo: "Relógio", icone: "watch", cor: "#4C6EF5", descricao: "Conectar smartwatch / Health Connect" },
  { id: "nutricionista", rotulo: "Nutri", icone: "message-circle", cor: "#0A9E6B", descricao: "Conversar com o nutricionista" },
  { id: "nutricionistas", rotulo: "Nutris", icone: "users", cor: "#0E9F8E", descricao: "Ver nutricionistas, avaliações e perfis" },
  { id: "perfil", rotulo: "Perfil", icone: "user", cor: "#5C7268", descricao: "Seus dados e metas" },
];

export const PADRAO: IdAtalho[] = ["proxima-refeicao", "agua", "treino", "receitas"];
export const MAXIMO_ATALHOS = 8;
const CHAVE = "@geladeira:atalhos";

const validos = new Set<string>(CATALOGO.map((a) => a.id));

export async function carregarAtalhos(): Promise<IdAtalho[]> {
  try {
    const bruto = await AsyncStorage.getItem(CHAVE);
    if (!bruto) return PADRAO;
    const lido = JSON.parse(bruto);
    if (!Array.isArray(lido)) return PADRAO;
    const ids = [...new Set(lido.filter((x: unknown): x is IdAtalho => typeof x === "string" && validos.has(x)))];
    return ids.slice(0, MAXIMO_ATALHOS);
  } catch {
    return PADRAO;
  }
}

export async function salvarAtalhos(ids: IdAtalho[]) {
  await AsyncStorage.setItem(CHAVE, JSON.stringify(ids.slice(0, MAXIMO_ATALHOS)));
}
