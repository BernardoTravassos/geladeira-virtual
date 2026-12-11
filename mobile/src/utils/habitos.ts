import AsyncStorage from "@react-native-async-storage/async-storage";
import { alimentoDoItem } from "../data/alimentos";
import { ItemPrato, RegistroDoDia, migrarChaves } from "./refeicoes";

const PREFIXO = "@geladeira:refeicoes:";

function diaDeHoje() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export type Habitos = {
  /** O que a pessoa mais registra nesta refeição, do mais frequente ao menos (com a quantidade mais recente). */
  frequentes: ItemPrato[];
  /** A última vez que registrou esta refeição (sem contar hoje). */
  ultimo: { dia: string; itens: ItemPrato[] } | null;
};

/**
 * Lê os últimos 60 dias guardados no aparelho e tira daí os atalhos desta refeição:
 * os alimentos mais repetidos e a última refeição inteira.
 */
export async function carregarHabitos(chave: string): Promise<Habitos> {
  const vazio: Habitos = { frequentes: [], ultimo: null };
  try {
    const hoje = diaDeHoje();
    const chaves = (await AsyncStorage.getAllKeys())
      .filter((k) => k.startsWith(PREFIXO) && k.slice(PREFIXO.length) < hoje)
      .sort()
      .reverse()
      .slice(0, 60);
    if (chaves.length === 0) return vazio;
    const pares = await AsyncStorage.multiGet(chaves);
    const contagem = new Map<string, { n: number; item: ItemPrato }>();
    let ultimo: Habitos["ultimo"] = null;
    // Do dia mais novo para o mais antigo: o primeiro registro visto de cada alimento tem a quantidade mais recente.
    for (const [k, bruto] of pares) {
      if (!bruto) continue;
      let reg;
      try {
        reg = (migrarChaves(JSON.parse(bruto) as RegistroDoDia))[chave];
      } catch {
        continue;
      }
      const itens = (reg?.itens ?? []).filter((i) => alimentoDoItem(i));
      if (itens.length === 0) continue;
      if (!ultimo) ultimo = { dia: k.slice(PREFIXO.length), itens };
      for (const it of itens) {
        const c = contagem.get(it.alimentoId);
        if (c) c.n += 1;
        else contagem.set(it.alimentoId, { n: 1, item: it });
      }
    }
    const frequentes = [...contagem.values()].sort((a, b) => b.n - a.n).slice(0, 8).map((c) => c.item);
    return { frequentes, ultimo };
  } catch {
    return vazio;
  }
}

/** "ontem", "há 3 dias" ou "12/11", a partir do "AAAA-MM-DD". */
export function quandoFoi(dia: string): string {
  const [a, m, d] = dia.split("-").map(Number);
  const dias = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(a, m - 1, d).getTime()) / 86400000);
  if (dias <= 1) return "ontem";
  if (dias < 7) return `há ${dias} dias`;
  return `${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}`;
}

// ───────── Minhas refeições (combos) ─────────

export type Combo = { id: string; nome: string; itens: ItemPrato[] };
const CHAVE_COMBOS = "@geladeira:combos";

export async function carregarCombos(): Promise<Combo[]> {
  try {
    const bruto = await AsyncStorage.getItem(CHAVE_COMBOS);
    return bruto ? (JSON.parse(bruto) as Combo[]) : [];
  } catch {
    return [];
  }
}

async function gravar(lista: Combo[]) {
  await AsyncStorage.setItem(CHAVE_COMBOS, JSON.stringify(lista));
  return lista;
}

export async function salvarCombo(nome: string, itens: ItemPrato[]): Promise<Combo[]> {
  const lista = await carregarCombos();
  const novo: Combo = { id: `combo-${Date.now()}`, nome: nome.trim(), itens };
  // Mesmo nome: atualiza em vez de duplicar.
  const semIgual = lista.filter((c) => c.nome.toLowerCase() !== novo.nome.toLowerCase());
  return gravar([novo, ...semIgual].slice(0, 30));
}

export async function removerCombo(id: string): Promise<Combo[]> {
  return gravar((await carregarCombos()).filter((c) => c.id !== id));
}
