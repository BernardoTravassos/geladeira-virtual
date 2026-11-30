import AsyncStorage from "@react-native-async-storage/async-storage";
import { gravarDia } from "./sincronizacao";
import { reagendarLembretes, registrarGoleAgora } from "./lembretes";

// Mesma chave que components/CardAgua.tsx usa: uma lista de goles (ml) por dia.
const chaveDoDia = () => {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `@geladeira:agua:${d.getFullYear()}-${mm}-${dd}`;
};

/** Desfaz um gole: tira do dia o último registro com essa quantidade. */
export async function removerAgua(ml: number, dia: string) {
  const chave = `@geladeira:agua:${dia}`;
  try {
    const lista = JSON.parse((await AsyncStorage.getItem(chave)) ?? "[]");
    const i = Array.isArray(lista) ? lista.lastIndexOf(ml) : -1;
    if (i < 0) return;
    lista.splice(i, 1);
    await gravarDia(chave, JSON.stringify(lista));
    reagendarLembretes();
  } catch {
    // lista ilegível: não há o que desfazer
  }
}

/** Soma um gole ao que a pessoa bebeu hoje (ou no dia informado, "AAAA-MM-DD"). */
export async function registrarAgua(ml: number, dia?: string) {
  const chave = dia ? `@geladeira:agua:${dia}` : chaveDoDia();
  let lista: number[] = [];
  try {
    const bruto = await AsyncStorage.getItem(chave);
    const lido = bruto ? JSON.parse(bruto) : [];
    if (Array.isArray(lido)) lista = lido.filter((n: unknown) => typeof n === "number");
  } catch {
    // começa uma lista nova
  }
  await gravarDia(chave, JSON.stringify([...lista, ml]));
  if (chave === chaveDoDia()) registrarGoleAgora();
  reagendarLembretes();
}
