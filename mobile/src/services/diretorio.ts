import AsyncStorage from "@react-native-async-storage/async-storage";
import * as ImagePicker from "expo-image-picker";
import { api } from "./api";

/** Diretório de nutricionistas, avaliações e a página do próprio profissional (descrição, foto, feed). */

export const MAX_POSTS = 10;
export const MAX_VIDEO_SEG = 30;

async function auth() {
  const token = await AsyncStorage.getItem("@geladeira:token");
  return { headers: { Authorization: `Bearer ${token}` } };
}

export type ResumoNutri = {
  id: string; nome: string; crn: string; fotoUrl: string | null; descricao: string | null;
  avaliacoes: number; nota: number | null; atendidos: number;
};
export type PostNutri = { id: string; tipo: "foto" | "video"; url: string; legenda: string | null; duracaoSeg: number | null; criadoEm: string };
export type PaginaNutri = {
  id: string; nome: string; crn: string; fotoUrl: string | null; descricao: string | null;
  nota: number | null; avaliacoes: number; distribuicao: { estrelas: number; qtd: number }[];
  atendidos: number; posts: PostNutri[];
  podeAvaliar: boolean; minhaAvaliacao: { nota: number; comentario: string | null } | null; ehMeuPerfil: boolean;
};
export type Avaliacao = { nota: number; comentario: string | null; criadoEm: string; autor: string };

export async function listarNutricionistas(q?: string): Promise<ResumoNutri[]> {
  const { data } = await api.get("/nutritionists", { ...(await auth()), params: q ? { q } : undefined });
  return data;
}
export async function obterNutricionista(id: string | "me"): Promise<PaginaNutri> {
  const { data } = await api.get(`/nutritionists/${id}`, await auth());
  return data;
}
export async function listarAvaliacoes(id: string, pagina = 0): Promise<Avaliacao[]> {
  const { data } = await api.get(`/nutritionists/${id}/reviews`, { ...(await auth()), params: { pagina } });
  return data;
}
export async function avaliarNutricionista(id: string, nota: number, comentario: string) {
  await api.put(`/nutritionists/${id}/reviews`, { nota, comentario }, await auth());
}
export async function removerAvaliacao(id: string) {
  await api.delete(`/nutritionists/${id}/reviews`, await auth());
}

// ───────────── lado do nutricionista: a própria página ─────────────

export async function salvarDescricao(descricao: string) {
  await api.put("/nutritionist/me/profile", { descricao }, await auth());
}
export async function removerFotoPerfil() {
  await api.put("/nutritionist/me/profile", { removerFoto: true }, await auth());
}
export async function apagarPost(id: string) {
  await api.delete(`/nutritionist/me/posts/${id}`, await auth());
}

export type MidiaEscolhida = { uri: string; contentType: string; tipo: "foto" | "video"; duracaoSeg?: number };

const FORMATOS_FOTO = ["image/jpeg", "image/png", "image/webp"];

/** Abre a galeria. Vídeo só até 30 s; foto de perfil sai quadrada. Devolve null se a pessoa cancelou. */
export async function escolherMidia(opcoes: { video?: boolean; perfil?: boolean }): Promise<MidiaEscolhida | null> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) throw new Error("Permita o acesso às fotos para continuar.");
  const r = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: opcoes.video ? ["images", "videos"] : ["images"],
    videoMaxDuration: MAX_VIDEO_SEG,
    allowsEditing: !!opcoes.perfil,
    aspect: opcoes.perfil ? [1, 1] : undefined,
    quality: 0.8,
  });
  if (r.canceled || !r.assets?.[0]) return null;
  const a = r.assets[0];
  if (a.type === "video") {
    const seg = (a.duration ?? 0) / 1000; // o seletor do Android nem sempre corta: conferimos aqui
    if (seg > MAX_VIDEO_SEG + 0.5) throw new Error(`O vídeo tem ${Math.round(seg)} s. O limite é ${MAX_VIDEO_SEG} segundos.`);
    const ct = a.mimeType === "video/quicktime" ? "video/quicktime" : "video/mp4";
    return { uri: a.uri, contentType: ct, tipo: "video", duracaoSeg: Math.max(1, Math.ceil(seg)) };
  }
  const ct = a.mimeType && FORMATOS_FOTO.includes(a.mimeType) ? a.mimeType : "image/jpeg";
  return { uri: a.uri, contentType: ct, tipo: "foto" };
}

/** Envia o arquivo direto ao armazenamento (URL assinada pelo servidor) e devolve a chave dele. */
export async function enviarMidia(m: MidiaEscolhida, finalidade: "foto-perfil" | "feed"): Promise<string> {
  const { data } = await api.post("/nutritionist/me/media-url", { contentType: m.contentType, finalidade }, await auth());
  const arquivo = await (await fetch(m.uri)).blob();
  const resp = await fetch(data.urlEnvio, { method: "PUT", headers: { "Content-Type": m.contentType }, body: arquivo });
  if (!resp.ok) throw new Error("Não foi possível enviar o arquivo. Tente de novo.");
  return data.chave;
}

export async function definirFotoPerfil(chave: string) {
  await api.put("/nutritionist/me/profile", { fotoChave: chave }, await auth());
}
export async function publicarNoFeed(chave: string, m: MidiaEscolhida, legenda: string) {
  await api.post("/nutritionist/me/posts", { tipo: m.tipo, chave, legenda, duracaoSeg: m.duracaoSeg }, await auth());
}

/** Mensagem legível para um erro da API ou do envio. */
export const mensagemDeErro = (e: any, padrao: string) => e?.response?.data?.error || e?.message || padrao;
