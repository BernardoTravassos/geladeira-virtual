import type { Alimento } from "../data/alimentos";

/** Uma quantidade pronta para escolher: "2 fatias" = 50 g. */
export type OpcaoQuantidade = { rotulo: string; gramas: number };

const IRREGULARES: Record<string, string> = { "pão": "pães", pastel: "pastéis", "mão": "mãos", "limão": "limões" };

function pluralDaPalavra(p: string): string {
  const baixa = p.toLowerCase();
  if (IRREGULARES[baixa]) return IRREGULARES[baixa];
  if (baixa.endsWith("ão")) return p.slice(0, -2) + "ões";
  if (/[rz]$/.test(baixa)) return p + "es";
  if (baixa.endsWith("m")) return p.slice(0, -1) + "ns";
  if (baixa.endsWith("s")) return p;
  return p + "s";
}

/** "colher de sopa" → "colheres de sopa"; "maçã média" → "maçãs médias". Só o que vem antes do "de" vai para o plural. */
export function pluralDoRotulo(rotulo: string): string {
  const palavras = rotulo.split(" ");
  const corte = palavras.findIndex((w) => w === "de" || w === "do" || w === "da");
  return palavras.map((w, i) => (corte !== -1 && i >= corte ? w : pluralDaPalavra(w))).join(" ");
}

const juntar = (n: number, rotulo: string) => `${n} ${n === 1 ? rotulo : pluralDoRotulo(rotulo)}`;

/**
 * Lê a dica de medida do catálogo ("1 fatia ≈ 25 g", "2 ovos ≈ 110 g") e devolve a unidade
 * com o peso de UMA unidade. Sem dica no formato esperado, devolve null.
 */
export function unidadeDoAlimento(al: Alimento): { rotulo: string; gramas: number } | null {
  if (!al.medida) return null;
  const m = al.medida.match(/^(\d+(?:[.,]\d+)?)\s+(.+?)\s*≈\s*(\d+(?:[.,]\d+)?)\s*(?:g|ml)\b/i);
  if (!m) return null;
  const qtd = Number(m[1].replace(",", "."));
  const total = Number(m[3].replace(",", "."));
  if (!qtd || !total) return null;
  let rotulo = m[2].trim();
  if (qtd > 1 && rotulo.endsWith("s")) rotulo = rotulo.slice(0, -1); // "ovos" → "ovo"
  return { rotulo, gramas: total / qtd };
}

/**
 * Opções de quantidade para escolher com um toque: em unidades quando o catálogo sabe
 * ("1 fatia, 2 fatias…"), senão em frações da porção comum ("½ porção, 1 porção…").
 */
export function opcoesDeQuantidade(al: Alimento): OpcaoQuantidade[] {
  const un = unidadeDoAlimento(al);
  if (un) {
    // Unidades grandes (um bife, uma maçã) chegam a 3; as pequenas (uma colher) vão mais longe.
    const ate = un.gramas >= 80 ? 3 : 5;
    return Array.from({ length: ate }, (_, i) => ({ rotulo: juntar(i + 1, un.rotulo), gramas: Math.round(un.gramas * (i + 1)) }));
  }
  const p = al.porcaoPadrao;
  return [
    { rotulo: "½ porção", gramas: Math.round(p * 0.5) },
    { rotulo: "1 porção", gramas: Math.round(p) },
    { rotulo: "1½ porção", gramas: Math.round(p * 1.5) },
    { rotulo: "2 porções", gramas: Math.round(p * 2) },
  ].filter((o, i, l) => o.gramas >= 1 && l.findIndex((x) => x.gramas === o.gramas) === i);
}

/** Quanto o + e o − mudam: uma unidade quando existe, senão 10 g (5 g para porções pequenas). */
export function passoDeQuantidade(al: Alimento): number {
  const un = unidadeDoAlimento(al);
  if (un) return Math.max(1, Math.round(un.gramas));
  return al.porcaoPadrao <= 40 ? 5 : 10;
}

/** "120 g" ou, quando bate com uma unidade, "2 fatias". */
export function descreverQuantidade(al: Alimento, gramas: number): string {
  const un = unidadeDoAlimento(al);
  if (un) {
    const n = gramas / un.gramas;
    if (n >= 1 && Math.abs(n - Math.round(n)) < 0.04 && n <= 12) return juntar(Math.round(n), un.rotulo);
  }
  return `${Math.round(gramas)} g`;
}
