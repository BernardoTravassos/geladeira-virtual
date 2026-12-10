import AsyncStorage from "@react-native-async-storage/async-storage";

/** Blocos ("quadrantes") da tela principal que a pessoa pode ligar, desligar e reordenar. */
export type IdSecao = "anel" | "atalhos" | "geladeira" | "refeicoes" | "agua" | "consultas"
  | "smartwatch" | "atividade" | "sequencia" | "nutricionista";

export const SECOES: { id: IdSecao; rotulo: string; descricao: string; icone: string }[] = [
  { id: "anel", rotulo: "Calorias e macros", descricao: "Anel de progresso do dia", icone: "target" },
  { id: "atalhos", rotulo: "Atalhos", descricao: "Seus atalhos rápidos", icone: "grid" },
  { id: "geladeira", rotulo: "Foto da geladeira", descricao: "Gerar o cardápio com o que você tem", icone: "camera" },
  { id: "smartwatch", rotulo: "Smartwatch", descricao: "Conectar o relógio e ver passos e gasto do dia", icone: "watch" },
  { id: "atividade", rotulo: "Atividade e treino", descricao: "Registrar treinos e ver o gasto do dia", icone: "activity" },
  { id: "sequencia", rotulo: "Sequência de dias", descricao: "Seus dias seguidos e o próximo prêmio", icone: "zap" },
  { id: "nutricionista", rotulo: "Meu nutricionista", descricao: "Vincular ou ver seu nutricionista", icone: "user-check" },
  { id: "refeicoes", rotulo: "Refeições do dia", descricao: "O plano e o que já foi registrado", icone: "list" },
  { id: "agua", rotulo: "Hidratação", descricao: "Copo de água e meta do dia", icone: "droplet" },
  { id: "consultas", rotulo: "Consultas recentes", descricao: "Últimas refeições registradas", icone: "clock" },
];

/** Todos os blocos, na ordem em que aparecem na folha de personalização. */
export const TODAS: IdSecao[] = SECOES.map((s) => s.id);
/** Quem nunca personalizou vê só os blocos clássicos; os novos entram quando a pessoa liga. */
export const ORDEM_PADRAO: IdSecao[] = ["anel", "atalhos", "geladeira", "refeicoes", "agua", "consultas"];
const CHAVE = "@geladeira:telaInicial";
const validos = new Set<string>(TODAS);

/** Lista de blocos visíveis, na ordem escolhida. Sem escolha salva, mostra todos. */
export async function carregarTelaInicial(): Promise<IdSecao[]> {
  try {
    const bruto = await AsyncStorage.getItem(CHAVE);
    if (!bruto) return ORDEM_PADRAO;
    const lido = JSON.parse(bruto);
    if (!Array.isArray(lido)) return ORDEM_PADRAO;
    return [...new Set(lido.filter((x: unknown): x is IdSecao => typeof x === "string" && validos.has(x)))];
  } catch {
    return ORDEM_PADRAO;
  }
}

export async function salvarTelaInicial(ids: IdSecao[]) {
  await AsyncStorage.setItem(CHAVE, JSON.stringify(ids));
}
