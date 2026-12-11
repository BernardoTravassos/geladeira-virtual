import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { registrarAgua, removerAgua } from "./agua";
import { chaveData } from "./dia";
import type { PropsWidget, RefeicaoWidget } from "../widgets/AguaWidget";

/**
 * Ponte entre o app e o widget da tela inicial (Android): água, calorias e refeições do dia.
 * O widget soma e desfaz água sozinho com o app fechado; ao abrir, o app aplica em cada dia o que foi
 * feito por lá e devolve ao widget a situação certa. Em Expo Go ou sem o módulo nativo, tudo é ignorado.
 */
let fila: Promise<void> = Promise.resolve();
const CHAVE_RESUMO = "@geladeira:widgetResumo";
const CHAVE_META_AGUA = "@geladeira:metaAguaMl"; // a mesma que utils/lembretes.ts grava

type Resumo = { metaKcal: number; kcal: number; refs: RefeicaoWidget[] };

/** Uma sincronização por vez: duas juntas somariam a mesma água duas vezes. */
export function sincronizarWidgetAgua(metaMl: number): Promise<void> {
  fila = fila.then(() => sincronizar(metaMl));
  return fila;
}

/** A tela inicial chama quando as calorias ou as refeições de hoje mudam. */
export async function publicarRefeicoesNoWidget(resumo: Resumo): Promise<void> {
  if (Platform.OS !== "android") return;
  try {
    const conta = (await AsyncStorage.getItem("@geladeira:contaAtual")) ?? "";
    await AsyncStorage.setItem(CHAVE_RESUMO, JSON.stringify({ ...resumo, conta, dia: chaveData(new Date()) }));
    const metaAgua = Number(await AsyncStorage.getItem(CHAVE_META_AGUA)) || 2500;
    await sincronizarWidgetAgua(metaAgua);
  } catch {
    // o widget é um extra: nunca atrapalha o app
  }
}

async function sincronizar(metaMl: number) {
  if (Platform.OS !== "android") return;
  try {
    const { lerPropsDoWidget } = require("../../modules/widget-agua");
    const { default: widget } = require("../widgets/AguaWidget");

    const conta = (await AsyncStorage.getItem("@geladeira:contaAtual")) ?? "";
    const bruto = await lerPropsDoWidget("AguaWidget");
    // `pend` é o formato do widget anterior; pode haver água guardada nele.
    const props: (PropsWidget & { pend?: Record<string, number> }) | null = bruto ? JSON.parse(bruto) : null;
    // O que foi marcado no widget por outra conta não entra nesta.
    if (props && (!props.conta || props.conta === conta)) {
      const antigas = Object.entries(props.pend ?? {}).map(([d, ml]) => ({ d, ml: Number(ml) }));
      for (const { d, ml } of [...antigas, ...(props.ops ?? [])]) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) continue;
        if (ml > 0) await registrarAgua(ml, d);
        else if (ml < 0) await removerAgua(-ml, d);
      }
    }

    const hoje = chaveData(new Date());
    const resumo = await lerJson(CHAVE_RESUMO);
    const meu = resumo?.conta === conta ? resumo : null;
    const deHoje = meu?.dia === hoje;
    const goles = await lerJson(`@geladeira:agua:${hoje}`);
    const treinos = await lerJson(`@geladeira:treinos:${hoje}`);
    const novo: PropsWidget = {
      conta,
      dia: hoje,
      goles: Array.isArray(goles) ? goles.filter((n: unknown) => typeof n === "number") : [],
      meta: metaMl,
      ops: [],
      treinos: Array.isArray(treinos) ? treinos.length : 0,
      ...(await sequencia()),
      ...(meu && {
        metaKcal: meu.metaKcal,
        kcal: deHoje ? meu.kcal : 0,
        refs: deHoje ? meu.refs : meu.refs.map((r: RefeicaoWidget) => ({ ...r, ok: false })),
      }),
    };
    widget.updateSnapshot(novo);
    // Os demais widgets mostram os mesmos números.
    for (const outro of [
      require("../widgets/DiaWidget"), require("../widgets/KcalWidget"), require("../widgets/RefeicoesWidget"), require("../widgets/AguaMiniWidget"),
      require("../widgets/TreinoWidget"), require("../widgets/SugestaoWidget"), require("../widgets/SequenciaWidget"),
    ]) outro.default.updateSnapshot(novo);
  } catch {
    // sem widget instalado ou sem build nativo: o app segue normal
  }
}

/** Dias seguidos com alguma refeição registrada, terminando hoje ou ontem. */
async function sequencia(): Promise<{ seq: number; seqDia: string }> {
  const d = new Date();
  const temRegistro = async () => Object.keys((await lerJson(`@geladeira:refeicoes:${chaveData(d)}`)) ?? {}).length > 0;
  if (!(await temRegistro())) d.setDate(d.getDate() - 1); // hoje ainda pode ser registrado
  const seqDia = chaveData(d);
  let seq = 0;
  while (seq < 3650 && (await temRegistro())) {
    seq++;
    d.setDate(d.getDate() - 1);
  }
  return { seq, seqDia };
}

async function lerJson(chave: string): Promise<any> {
  try {
    const bruto = await AsyncStorage.getItem(chave);
    return bruto ? JSON.parse(bruto) : null;
  } catch {
    return null;
  }
}
