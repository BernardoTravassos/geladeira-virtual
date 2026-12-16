import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { api } from "./api";

/** Conversa entre nutricionista e paciente. O servidor só atende as duas pontas de um vínculo ativo. */

export type Mensagem = { id: string; minha: boolean; texto: string; criadoEm: string; lida: boolean };

async function auth() {
  const token = await AsyncStorage.getItem("@geladeira:token");
  return { headers: { Authorization: `Bearer ${token}` } };
}

export async function listarMensagens(vinculoId: string): Promise<Mensagem[]> {
  const { data } = await api.get(`/messages/${vinculoId}`, await auth());
  return data;
}

/** O id nasce aqui: repetir o envio depois de uma falha de rede não duplica a mensagem. */
export async function enviarMensagem(vinculoId: string, id: string, texto: string): Promise<Mensagem> {
  const { data } = await api.post(`/messages/${vinculoId}`, { id, texto }, await auth());
  return data;
}

export const novoId = () =>
  "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 3) | 8).toString(16);
  });

/** Enquanto `ativo`, chama `tarefa` agora e a cada `ms` (só com o app aberto na frente). */
export function useRepetir(tarefa: () => void, ms: number, ativo: boolean) {
  useEffect(() => {
    if (!ativo) return;
    tarefa();
    const t = setInterval(() => { if (AppState.currentState === "active") tarefa(); }, ms);
    return () => clearInterval(t);
  }, [tarefa, ms, ativo]);
}

/** Total de mensagens não lidas por vínculo. Sem rede, mantém o último valor. */
export function useNaoLidas(ativo: boolean): Record<string, number> {
  const [totais, setTotais] = useState<Record<string, number>>({});
  const buscar = useCallback(async () => {
    try {
      const { data } = await api.get("/messages/unread", await auth());
      setTotais(Object.fromEntries((data as { vinculoId: string; total: number }[]).map((l) => [l.vinculoId, l.total])));
    } catch {}
  }, []);
  useRepetir(buscar, 20000, ativo);
  return totais;
}
