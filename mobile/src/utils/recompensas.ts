import AsyncStorage from "@react-native-async-storage/async-storage";
import { api } from "../services/api";
import { chaveData } from "./dia";
import { DEV } from "../config/dev";

/** Marco de sequência como o servidor devolve (GET /rewards). */
export type MarcoServidor = { dias: number; conquistado: boolean; resgatadoEm: string | null };
export type Recompensas = { sequenciaAtual: number; melhorSequencia: number; marcos: MarcoServidor[] };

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

/** Progresso e marcos; null se não der (sem internet, modo demo). */
export async function carregarRecompensas(): Promise<Recompensas | null> {
  if (DEV.MODO_DEMO) return null;
  try {
    const { data } = await api.get("/rewards", { headers: await cabecalho(), params: { hoje: chaveData(new Date()) } });
    return data;
  } catch {
    return null;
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
