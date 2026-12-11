import AsyncStorage from "@react-native-async-storage/async-storage";
import { api } from "../services/api";
import { chaveData } from "./dia";
import { DEV } from "../config/dev";

/** Marco de sequência como o servidor devolve (GET /rewards). */
export type MarcoServidor = { dias: number; conquistado: boolean; resgatadoEm: string | null };
export type Recompensas = {
  sequenciaAtual: number; melhorSequencia: number; marcos: MarcoServidor[];
  /** true = calculado só com os registros do aparelho (o servidor não respondeu); sem resgate. */
  local?: boolean;
};

/**
 * O que cada marco dá. Os marcos (dias) precisam ser os mesmos de RewardsController.cs.
 * `descontoEmBreve`: o desconto no plano só vale quando a cobrança pela loja existir (ver PaywallCard).
 */
export const PREMIOS: {
  dias: number;
  titulo: string;
  selo: string;
  cor: string;
  icone: "award" | "star" | "zap" | "shield";
  descricao: string;
  descontoEmBreve?: string;
}[] = [
  { dias: 7, titulo: "Semana firme", selo: "Selo bronze", cor: "#B8743A", icone: "award", descricao: "7 dias seguidos registrando suas refeições." },
  { dias: 30, titulo: "Mês de ferro", selo: "Selo prata", cor: "#8A97A6", icone: "shield", descricao: "30 dias seguidos: o hábito já é seu.", descontoEmBreve: "Desconto no plano" },
  { dias: 90, titulo: "Trimestre imbatível", selo: "Selo ouro", cor: "#E0A800", icone: "star", descricao: "90 dias seguidos, três meses de constância.", descontoEmBreve: "Desconto maior no plano" },
  { dias: 365, titulo: "Um ano de hábito", selo: "Selo diamante", cor: "#3AA6D8", icone: "zap", descricao: "365 dias seguidos. Lenda da geladeira!", descontoEmBreve: "Desconto especial no plano" },
];

async function cabecalho() {
  const token = await AsyncStorage.getItem("@geladeira:token");
  return token ? { Authorization: `Bearer ${token}` } : undefined;
}

const MARCOS = [7, 30, 90, 365];
const PREFIXO_REFEICOES = "@geladeira:refeicoes:";
const diaNumero = (d: string) => { const [a, m, x] = d.split("-").map(Number); return Math.round(Date.UTC(a, m - 1, x) / 86400000); };

/** Mesma conta do servidor (RewardsController), feita com os registros guardados no aparelho. */
async function recompensasLocais(): Promise<Recompensas | null> {
  try {
    const chaves = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(PREFIXO_REFEICOES));
    const pares = await AsyncStorage.multiGet(chaves);
    const dias = pares
      .filter(([, v]) => { try { const o = JSON.parse(v ?? ""); return o && typeof o === "object" && !Array.isArray(o) && Object.keys(o).length > 0; } catch { return false; } })
      .map(([k]) => diaNumero(k.slice(PREFIXO_REFEICOES.length)))
      .filter((n) => Number.isFinite(n))
      .sort((a, b) => a - b)
      .filter((n, i, l) => i === 0 || n !== l[i - 1]);
    let melhor = 0, corrida = 0;
    dias.forEach((d, i) => { corrida = i > 0 && d === dias[i - 1] + 1 ? corrida + 1 : 1; melhor = Math.max(melhor, corrida); });
    const ultimo = dias[dias.length - 1];
    const hoje = diaNumero(chaveData(new Date()));
    const atual = ultimo !== undefined && ultimo >= hoje - 1 && ultimo <= hoje ? corrida : 0;
    return { sequenciaAtual: atual, melhorSequencia: melhor, marcos: MARCOS.map((dias) => ({ dias, conquistado: melhor >= dias, resgatadoEm: null })), local: true };
  } catch {
    return null;
  }
}

/** Progresso e marcos. Se o servidor não responde (ou ainda não tem esta rota), usa os registros do aparelho. */
export async function carregarRecompensas(): Promise<Recompensas | null> {
  if (DEV.MODO_DEMO) return recompensasLocais();
  try {
    const { data } = await api.get("/rewards", { headers: await cabecalho(), params: { hoje: chaveData(new Date()) } });
    return data;
  } catch {
    return recompensasLocais();
  }
}

export async function resgatarMarco(dias: number): Promise<boolean> {
  try {
    await api.post(`/rewards/${dias}/resgatar`, null, { headers: await cabecalho(), params: { hoje: chaveData(new Date()) } });
    return true;
  } catch {
    return false;
  }
}
