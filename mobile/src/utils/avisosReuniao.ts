import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { cadastrarAparelho, removerAparelho, type ReuniaoMarcada } from "../services/agenda";

/**
 * Avisos de reunião.
 *  1) Lembretes LOCAIS (15 min antes e na hora): agendados no próprio celular a partir da lista do servidor.
 *     Não dependem de internet nem de configuração de push, então funcionam sempre.
 *  2) Push (expo-notifications + token do Expo): "reunião marcada", "sua nutricionista entrou". Precisa que o
 *     app tenha o Firebase configurado no Android; sem isso o cadastro falha em silêncio e só os locais valem.
 * O módulo nativo é opcional (require guardado): num build antigo tudo vira no-op.
 */
type Notif = typeof import("expo-notifications");
let N: Notif | null = null;
try { if (Platform.OS !== "web") N = require("expo-notifications"); } catch { N = null; }

const CANAL = "reunioes";
const PREFIXO = "reuniao-";
const CHAVE_TOKEN = "@geladeira:pushToken";
let canalPronto: Promise<unknown> | null = null;

function criarCanal() {
  if (!N || Platform.OS !== "android") return Promise.resolve();
  canalPronto ??= N.setNotificationChannelAsync(CANAL, { name: "Reuniões", importance: N.AndroidImportance.HIGH, lightColor: "#1F5D3A" })
    .then(() => N!.setNotificationChannelAsync("mensagens", { name: "Mensagens", importance: N!.AndroidImportance.HIGH, lightColor: "#1F5D3A" }))
    .catch(() => {});
  return canalPronto;
}

/** Cadastra o aparelho no servidor para receber push. Chamar depois do login, sem esperar o resultado. */
export async function registrarPush(): Promise<void> {
  if (!N) return;
  try {
    await criarCanal();
    let perm = await N.getPermissionsAsync();
    if (!perm.granted && perm.canAskAgain !== false) perm = await N.requestPermissionsAsync();
    if (!perm.granted) return;
    const projectId = (Constants.expoConfig as any)?.extra?.eas?.projectId ?? (Constants as any).easConfig?.projectId;
    const { data } = await N.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
    if (!data) return;
    await cadastrarAparelho(data, Platform.OS);
    await AsyncStorage.setItem(CHAVE_TOKEN, data);
  } catch {
    // sem Firebase/permissão/rede: ficam só os lembretes locais
  }
}

/** Ao sair da conta: o aparelho deixa de receber os avisos dela. */
export async function removerPush(): Promise<void> {
  try {
    const t = await AsyncStorage.getItem(CHAVE_TOKEN);
    if (t) { await removerAparelho(t); await AsyncStorage.removeItem(CHAVE_TOKEN); }
  } catch {}
  await agendarLembretesReuniao([]); // lembretes locais desta conta também saem
}

/** Refaz os lembretes locais conforme a agenda: some o que foi cancelado, entra o que foi marcado. */
export async function agendarLembretesReuniao(proximas: ReuniaoMarcada[]): Promise<void> {
  if (!N) return;
  try {
    await criarCanal();
    const perm = await N.getPermissionsAsync();
    const existentes = (await N.getAllScheduledNotificationsAsync()).filter((n) => n.identifier.startsWith(PREFIXO));
    const querer = new Map<string, { quando: Date; titulo: string; corpo: string }>();
    const agora = Date.now();
    for (const r of proximas) {
      if (r.status !== "agendada") continue;
      const inicio = new Date(r.quando);
      const com = r.papel === "nutricionista" ? r.outro.nome.split(" ")[0] : r.outro.nome;
      const hora = inicio.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
      const antes = new Date(inicio.getTime() - 15 * 60000);
      if (antes.getTime() > agora) querer.set(`${PREFIXO}${r.id}-15`, { quando: antes, titulo: "Reunião em 15 minutos", corpo: `${com} às ${hora}. Já deixe a câmera e o microfone prontos.` });
      if (inicio.getTime() > agora) querer.set(`${PREFIXO}${r.id}-0`, { quando: inicio, titulo: "Está na hora da reunião", corpo: `Sua reunião com ${com} começa agora. Toque para entrar.` });
    }
    for (const e of existentes) if (!querer.has(e.identifier)) await N.cancelScheduledNotificationAsync(e.identifier).catch(() => {});
    if (!perm.granted) return;
    const jaTem = new Set(existentes.map((e) => e.identifier));
    for (const [id, q] of querer) {
      if (jaTem.has(id)) continue;
      const r = proximas.find((x) => id.startsWith(`${PREFIXO}${x.id}-`))!;
      await N.scheduleNotificationAsync({
        identifier: id,
        content: { title: q.titulo, body: q.corpo, sound: true, data: { tipo: "reuniao-entrar", reuniaoId: r.id, vinculoId: r.vinculoId } },
        trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: q.quando, ...(Platform.OS === "android" ? { channelId: CANAL } : {}) },
      }).catch(() => {});
    }
  } catch {}
}

/**
 * Toque numa notificação de reunião. Lembretes e "entrou na sala" levam à sala; "marcada/remarcada/cancelada"
 * levam à agenda. Devolve a função que desliga o ouvinte.
 */
export function ouvirToquesDeReuniao(aoAbrir: (destino: "sala" | "agenda" | "conversa", vinculoId: string) => void): () => void {
  if (!N) return () => {};
  const tratar = (resp: any) => {
    const d = resp?.notification?.request?.content?.data;
    if (!d || typeof d.tipo !== "string" || typeof d.vinculoId !== "string") return;
    if (d.tipo === "mensagem") aoAbrir("conversa", d.vinculoId);
    else if (d.tipo.startsWith("reuniao")) aoAbrir(d.tipo === "reuniao" ? "agenda" : "sala", d.vinculoId);
  };
  try {
    N.getLastNotificationResponseAsync?.().then((r) => r && tratar(r)).catch(() => {});
    const sub = N.addNotificationResponseReceivedListener(tratar);
    return () => sub.remove();
  } catch {
    return () => {};
  }
}
