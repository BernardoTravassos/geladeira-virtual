import AsyncStorage from "@react-native-async-storage/async-storage";
import { api } from "./api";

/** Agenda e histórico de reuniões (servidor). Datas chegam e saem em ISO/UTC; a tela mostra no fuso do aparelho. */

export type StatusReuniao = "agendada" | "em_andamento" | "concluida" | "cancelada" | "nao_realizada";

export type ReuniaoMarcada = {
  id: string;
  vinculoId: string;
  quando: string;
  duracaoMin: number;
  status: StatusReuniao;
  observacao: string | null;
  avulsa: boolean;
  duracaoSeg: number | null;
  iniciadaEm: string | null;
  resumo: string | null;
  papel: "nutricionista" | "paciente";
  outro: { id: string; nome: string; fotoUrl: string | null };
};

async function auth() {
  const token = await AsyncStorage.getItem("@geladeira:token");
  return { headers: { Authorization: `Bearer ${token}` } };
}

export async function listarReunioes(): Promise<{ proximas: ReuniaoMarcada[]; historico: ReuniaoMarcada[] }> {
  const { data } = await api.get("/meetings", await auth());
  return { proximas: data.proximas ?? [], historico: data.historico ?? [] };
}

export type DadosMarcacao = { vinculoId: string; quando: Date; duracaoMin: number; observacao?: string };

export async function marcarReuniao(d: DadosMarcacao) {
  await api.post("/meetings", { vinculoId: d.vinculoId, quando: d.quando.toISOString(), duracaoMin: d.duracaoMin, observacao: d.observacao }, await auth());
}

export async function remarcarReuniao(id: string, d: DadosMarcacao) {
  await api.put(`/meetings/${id}`, { vinculoId: d.vinculoId, quando: d.quando.toISOString(), duracaoMin: d.duracaoMin, observacao: d.observacao }, await auth());
}

export async function cancelarReuniao(id: string) {
  await api.delete(`/meetings/${id}`, await auth());
}

/** Fecha a reunião no histórico (duração e, se for o nutricionista, o resumo). Falhar aqui nunca atrapalha a saída da chamada. */
export async function encerrarReuniaoNoServidor(id: string, duracaoSeg: number, resumo?: object) {
  await api.post(`/meetings/${id}/end`, { duracaoSeg, resumo: resumo ? JSON.stringify(resumo) : undefined }, await auth());
}

export async function cadastrarAparelho(token: string, plataforma: string) {
  await api.post("/devices", { token, plataforma }, await auth());
}

export async function removerAparelho(token: string) {
  await api.delete("/devices", { ...(await auth()), params: { token } });
}

/** Mensagem de erro da API, ou o texto padrão. */
export const erroDaApi = (e: any, padrao: string) => e?.response?.data?.error || padrao;
