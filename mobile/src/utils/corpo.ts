import { calcularMetaAguaMl, calcularMetas, type PerfilApi } from "./nutricao";

/**
 * Corpo 3D da reunião: um modelo simples (não é exame, é uma ilustração) que muda
 * de forma conforme o cenário que a nutricionista monta: calorias, água, treino e
 * quantas semanas olhar para frente. Tudo aqui é conta pura, sem tela.
 */

export type Regiao = "cabeca" | "peito" | "bracos" | "abdomen" | "quadril" | "coxas" | "pernas";

export const REGIOES: { id: Regiao; nome: string }[] = [
  { id: "cabeca", nome: "Rosto e pescoço" },
  { id: "peito", nome: "Peito e ombros" },
  { id: "bracos", nome: "Braços" },
  { id: "abdomen", nome: "Abdômen" },
  { id: "quadril", nome: "Quadril" },
  { id: "coxas", nome: "Coxas" },
  { id: "pernas", nome: "Panturrilhas" },
];
export const nomeDaRegiao = (id?: string | null) => REGIOES.find((r) => r.id === id)?.nome ?? "";

/** O que a nutricionista ajusta e o paciente vê ao vivo. */
export type EstadoCorpo = {
  /** Gira sozinho, devagar. Ao arrastar, passa a manual. */
  auto: boolean;
  /** Último ângulo conhecido (graus), para quem entra depois. */
  giro: number;
  /** Cenário. Sem valor = o que o paciente já tem hoje. */
  kcal?: number;
  aguaMl?: number;
  treinoDias?: number;
  /** Olhar quantas semanas para frente (0 = hoje). */
  semanas: number;
  regiao?: Regiao | null;
  /** Regiões que a nutricionista quer trabalhar. */
  marcas: Regiao[];
};

export const CORPO_INICIAL: EstadoCorpo = { auto: true, giro: 20, semanas: 0, marcas: [] };

const limitar = (v: number, a: number, b: number) => Math.min(Math.max(v, a), b);
const num = (v: unknown, padrao: number) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : padrao; };

export type Base = {
  peso: number; altura: number; idade: number; masculino: number; // 0 = feminino, 1 = masculino
  gorduraPct: number;
  gastoKcal: number; metaKcal: number; metaAguaMl: number; treinoDias: number; minutosTreino: number;
};

/** Dados de partida, lidos do perfil do paciente. */
export function baseDoPerfil(perfil: PerfilApi | null): Base {
  const metas = calcularMetas(perfil);
  const peso = num(perfil?.peso_kg, 70);
  const altura = num(perfil?.altura_cm, 170);
  const idade = num(perfil?.idade, 30);
  const masculino = perfil?.sexo === "Masculino" ? 1 : perfil?.sexo === "Feminino" ? 0 : 0.5;
  const imc = peso / ((altura / 100) ** 2);
  const informada = Number(perfil?.gordura_pct);
  // Deurenberg: estimativa a partir de IMC, idade e sexo, quando o paciente não informou
  const estimada = 1.2 * imc + 0.23 * idade - 10.8 * masculino - 5.4;
  const gorduraPct = limitar(informada >= 3 && informada <= 60 ? informada : estimada, 5, 55);
  return {
    peso, altura, idade, masculino, gorduraPct,
    gastoKcal: metas.detalhes.gastoTotal, metaKcal: metas.calorias, metaAguaMl: calcularMetaAguaMl(perfil),
    treinoDias: limitar(Number(perfil?.dias_treino) || 0, 0, 7), minutosTreino: num(perfil?.minutos_treino, 45),
  };
}

export type Projecao = {
  peso: number; deltaKg: number; gordaKg: number; magraKg: number; deltaGordaKg: number; deltaMagraKg: number;
  gorduraPct: number; imc: number; aguaCorpoL: number; aguaCorpoPct: number;
  balancoKcal: number; hidratacao: number;
  /** Parâmetros que desenham o corpo (0 = referência do sexo). */
  adiposidade: number; musculo: number; inchaco: number;
  /** Quão "quente" (atenção) está cada região, de 0 a 1. */
  calor: Record<Regiao, number>;
};

/**
 * Para onde o corpo vai com o cenário. Usa 7.700 kcal por kg e uma adaptação de
 * 10%; a parte do peso que é gordura depende de treino e do sentido do balanço.
 */
export function projetar(base: Base, e: Pick<EstadoCorpo, "kcal" | "aguaMl" | "treinoDias" | "semanas">): Projecao {
  const kcal = e.kcal ?? base.metaKcal;
  const dias = e.treinoDias ?? base.treinoDias;
  const metTreino = 4.5; // (MET 5,5 − 1)
  const extraTreino = ((dias - base.treinoDias) / 7) * (base.minutosTreino / 60) * metTreino * base.peso;
  const balanco = kcal - (base.gastoKcal + extraTreino);
  const semanas = e.semanas;
  let delta = (balanco * 7 * semanas * 0.9) / 7700;
  const alt = base.altura / 100;
  delta = limitar(delta, 16 * alt * alt - base.peso, base.peso * 0.4);

  const gorda0 = (base.peso * base.gorduraPct) / 100;
  const magra0 = base.peso - gorda0;
  const forte = dias >= 3;
  const fracGorda = delta >= 0 ? (forte ? 0.5 : 0.78) : (forte ? 0.88 : 0.7);
  const gorda = Math.max(gorda0 + delta * fracGorda, base.peso * 0.04);
  const magra = magra0 + (delta - (gorda - gorda0));
  const peso = gorda + magra;

  const hidratacao = limitar((e.aguaMl ?? base.metaAguaMl) / Math.max(base.metaAguaMl, 1), 0, 1.6);
  // ~73% da massa magra é água; beber menos que o necessário reduz um pouco, beber mais, quase nada
  const ajusteHid = hidratacao >= 1 ? 1 + Math.min(hidratacao - 1, 0.3) * 0.02 : 1 - (1 - hidratacao) * 0.06;
  const aguaCorpoL = magra * 0.73 * ajusteHid;

  const refGordura = 12 + (1 - base.masculino) * 10 + 6; // ~18% homem, ~28% mulher
  const adiposidade = (gorda / peso * 100 - refGordura) / 14;
  const ffmi = magra / (alt * alt);
  const refFfmi = 16.5 + base.masculino * 2.5;
  const musculo = (ffmi - refFfmi) / 4;
  const inchaco = hidratacao < 1 ? -(1 - hidratacao) * 0.5 : Math.min(hidratacao - 1, 0.5) * 0.3;

  const m = base.masculino;
  const pesos: Record<Regiao, number> = {
    cabeca: 0.35, peito: 0.55, bracos: 0.5,
    abdomen: 0.7 + m * 0.5, quadril: 0.7 + (1 - m) * 0.5, coxas: 0.5 + (1 - m) * 0.5, pernas: 0.3,
  };
  const calor = {} as Record<Regiao, number>;
  (Object.keys(pesos) as Regiao[]).forEach((r) => { calor[r] = limitar((adiposidade - 0.1) * pesos[r] * 1.15, 0, 1); });

  return {
    peso, deltaKg: peso - base.peso, gordaKg: gorda, magraKg: magra, deltaGordaKg: gorda - gorda0, deltaMagraKg: magra - magra0,
    gorduraPct: (gorda / peso) * 100, imc: peso / (alt * alt), aguaCorpoL, aguaCorpoPct: (aguaCorpoL / peso) * 100,
    balancoKcal: balanco, hidratacao, adiposidade, musculo, inchaco, calor,
  };
}

/* ───────────────────────────── malha 3D ───────────────────────────── */

type Anel = { regiao: Regiao; x: number; y: number; z: number; rx: number; rz: number; cadeia: number };
type Ponto = [number, number, number]; // x, y, z (y para cima, 0 = pés, 1 = topo da cabeça)

export type Forma = { adiposidade: number; musculo: number; inchaco: number; masculino: number };

/** Interpola uma tabela [y, rx, rz] (y crescente). */
function perfil(tabela: number[][], y: number): [number, number] {
  if (y <= tabela[0][0]) return [tabela[0][1], tabela[0][2]];
  for (let i = 1; i < tabela.length; i++) {
    if (y <= tabela[i][0]) {
      const a = tabela[i - 1], b = tabela[i];
      const t = (y - a[0]) / (b[0] - a[0] || 1);
      return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    }
  }
  const u = tabela[tabela.length - 1];
  return [u[1], u[2]];
}

/** Monta os anéis (cortes horizontais) do corpo para uma forma. */
export function montarAneis(f: Forma): Anel[] {
  const m = f.masculino;
  const a = f.adiposidade;
  const mu = f.musculo;
  const inch = f.inchaco;
  const fem = 1 - m;
  // quanto cada região engorda (a) ou ganha músculo (mu)
  const gord = (kx: number, kz: number) => [1 + a * kx, 1 + a * kz] as const;
  const mus = (k: number) => 1 + mu * k;

  const aneis: Anel[] = [];
  const empurra = (regiao: Regiao, cadeia: number, x: number, y: number, rx: number, rz: number) =>
    aneis.push({ regiao, cadeia, x, y, z: 0, rx: Math.max(rx, 0.006), rz: Math.max(rz, 0.006) });

  // Tronco (cadeia 0): quadril → abdômen → peito → pescoço
  const tronco = [
    [0.47, 0.09, 0.064], [0.52, 0.098 + fem * 0.014, 0.072 + fem * 0.004], [0.56, 0.094 + fem * 0.008, 0.07],
    [0.60, 0.086, 0.066], [0.64, 0.078 + m * 0.008, 0.062], [0.68, 0.088, 0.066],
    [0.72, 0.1 + m * 0.01, 0.072 + fem * 0.008], [0.76, 0.11 + m * 0.012, 0.074 + fem * 0.014],
    [0.80, 0.12 + m * 0.018, 0.066], [0.83, 0.085, 0.052], [0.85, 0.042, 0.04], [0.875, 0.03, 0.032],
  ];
  const N_TRONCO = 24;
  for (let i = 0; i <= N_TRONCO; i++) {
    const y = 0.47 + (0.875 - 0.47) * (i / N_TRONCO);
    let [rx, rz] = perfil(tronco, y);
    let regiao: Regiao;
    if (y < 0.575) {
      regiao = "quadril"; const [kx, kz] = gord(0.5 + fem * 0.5, 0.8 + fem * 0.5); rx *= kx; rz *= kz; rx *= mus(0.04);
    } else if (y < 0.69) {
      regiao = "abdomen"; const [kx, kz] = gord(0.6 + m * 0.3, 0.9 + m * 0.6); rx *= kx; rz *= kz;
    } else if (y < 0.835) {
      regiao = "peito"; const [kx, kz] = gord(0.32, 0.4); rx *= kx * mus(0.13); rz *= kz * mus(0.1);
    } else {
      regiao = "cabeca"; const [kx, kz] = gord(0.18, 0.18); rx *= kx; rz *= kz;
    }
    empurra(regiao, 0, 0, y, rx * (1 + inch * 0.04), rz * (1 + inch * 0.04));
  }
  // Cabeça (elipsoide): continua a cadeia 0
  const cy = 0.937, ry = 0.064;
  const N_CAB = 9;
  for (let i = 1; i <= N_CAB; i++) {
    const t = -1 + 2 * (i / (N_CAB + 0.5)); // −1 .. ~1
    const k = Math.sqrt(Math.max(1 - t * t, 0.04));
    const [kx, kz] = gord(0.2, 0.2);
    empurra("cabeca", 0, 0, cy + t * ry, 0.046 * k * kx * (1 + inch * 0.1), 0.052 * k * kz * (1 + inch * 0.1));
  }

  // Pernas (cadeias 1 e 2)
  const perna = [
    [0.02, 0.026, 0.03], [0.06, 0.024, 0.026], [0.14, 0.034, 0.036], [0.19, 0.04, 0.042], [0.27, 0.034, 0.036],
    [0.33, 0.046, 0.05], [0.4, 0.056, 0.06], [0.47, 0.06, 0.064],
  ];
  const N_PERNA = 13;
  for (const lado of [-1, 1]) {
    const cadeia = lado < 0 ? 1 : 2;
    for (let i = 0; i <= N_PERNA; i++) {
      const y = 0.02 + (0.47 - 0.02) * (i / N_PERNA);
      let [rx, rz] = perfil(perna, y);
      const coxa = y >= 0.285;
      if (coxa) { const [kx, kz] = gord(0.5 + fem * 0.5, 0.55 + fem * 0.5); rx *= kx * mus(0.1); rz *= kz * mus(0.1); }
      else { const [kx, kz] = gord(0.18, 0.18); rx *= kx * mus(0.08); rz *= kz * mus(0.08); }
      const cx = lado * (0.052 + (1 - (y - 0.02) / 0.45) * 0.012);
      empurra(coxa ? "coxas" : "pernas", cadeia, cx, y, rx, rz);
    }
  }

  // Braços (cadeias 3 e 4): saem do ombro e descem levemente abertos
  const braco = [[0.5, 0.017, 0.019], [0.56, 0.021, 0.022], [0.62, 0.025, 0.026], [0.7, 0.032, 0.033], [0.78, 0.034, 0.035]];
  const N_BRACO = 11;
  for (const lado of [-1, 1]) {
    const cadeia = lado < 0 ? 3 : 4;
    for (let i = 0; i <= N_BRACO; i++) {
      const y = 0.5 + (0.795 - 0.5) * (i / N_BRACO);
      let [rx, rz] = perfil(braco, y);
      const [kx, kz] = gord(0.3, 0.3); rx *= kx * mus(0.14); rz *= kz * mus(0.14);
      const t = (y - 0.5) / 0.295; // 0 punho … 1 ombro
      const cx = lado * (0.205 - t * (0.205 - (0.136 + m * 0.014)));
      empurra("bracos", cadeia, cx, y, rx, rz);
    }
  }
  return aneis;
}

export type Segmento = { regiao: Regiao; frente: boolean };

export type Desenho = {
  /** Um par de caminhos SVG (frente e fundo) por região. */
  caminhos: Record<Regiao, { frente: string; fundo: string }>;
  /** Caixa de cada região na tela, para saber onde o dedo tocou. */
  caixas: Record<Regiao, { x0: number; y0: number; x1: number; y1: number }>;
};

const PONTOS = 20;
const MERIDIANOS = [0, 3, 5, 8, 10, 13, 15, 18];
const REG_IDS = REGIOES.map((r) => r.id);

/**
 * Gira os anéis em torno do eixo vertical e devolve os traços na tela.
 * `escala` é a altura do corpo em pixels; (cx, base) é o ponto dos pés.
 */
export function desenhar(aneis: Anel[], graus: number, escala: number, cx: number, base: number): Desenho {
  const rad = (graus * Math.PI) / 180;
  const cos = Math.cos(rad), sin = Math.sin(rad);
  const caminhos = {} as Desenho["caminhos"];
  const caixas = {} as Desenho["caixas"];
  for (const r of REG_IDS) { caminhos[r] = { frente: "", fundo: "" }; caixas[r] = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 }; }

  // pré-calcula os pontos de cada anel já girados
  const pts: { px: number; py: number; z: number }[][] = aneis.map((an) => {
    const linha: { px: number; py: number; z: number }[] = [];
    for (let k = 0; k < PONTOS; k++) {
      const ang = (k / PONTOS) * Math.PI * 2;
      const x = an.x + Math.cos(ang) * an.rx;
      const z = Math.sin(ang) * an.rz;
      const xr = x * cos + z * sin;
      const zr = -x * sin + z * cos;
      const f = 1 + zr * 0.5; // perspectiva leve: perto é maior
      linha.push({ px: cx + xr * escala * f, py: base - an.y * escala, z: zr });
    }
    return linha;
  });

  const acrescenta = (regiao: Regiao, a: { px: number; py: number; z: number }, b: { px: number; py: number; z: number }) => {
    const frente = (a.z + b.z) / 2 >= 0;
    const seg = `M${a.px.toFixed(1)} ${a.py.toFixed(1)}L${b.px.toFixed(1)} ${b.py.toFixed(1)}`;
    if (frente) caminhos[regiao].frente += seg; else caminhos[regiao].fundo += seg;
    const c = caixas[regiao];
    if (a.px < c.x0) c.x0 = a.px; if (a.px > c.x1) c.x1 = a.px;
    if (a.py < c.y0) c.y0 = a.py; if (a.py > c.y1) c.y1 = a.py;
  };

  for (let i = 0; i < aneis.length; i++) {
    const an = aneis[i];
    const linha = pts[i];
    for (let k = 0; k < PONTOS; k++) acrescenta(an.regiao, linha[k], linha[(k + 1) % PONTOS]);
    // meridianos: ligam este anel ao anterior da mesma cadeia
    const ant = i > 0 && aneis[i - 1].cadeia === an.cadeia ? pts[i - 1] : null;
    if (ant) for (const k of MERIDIANOS) acrescenta(an.regiao, ant[k], linha[k]);
  }
  return { caminhos, caixas };
}

/** Qual região está sob o toque (a menor caixa que contém o ponto). */
export function regiaoNoToque(caixas: Desenho["caixas"], x: number, y: number): Regiao | null {
  let melhor: Regiao | null = null;
  let area = Infinity;
  for (const r of REG_IDS) {
    const c = caixas[r];
    if (x >= c.x0 - 6 && x <= c.x1 + 6 && y >= c.y0 - 4 && y <= c.y1 + 4) {
      const a = (c.x1 - c.x0) * (c.y1 - c.y0);
      if (a < area) { area = a; melhor = r; }
    }
  }
  return melhor;
}

/** Cor do "mapa de calor": ciano (ok) → âmbar → rosa (atenção). */
export function corDoCalor(c: number): string {
  const pontos: [number, number, number][] = [[34, 211, 238], [245, 185, 66], [251, 113, 133]];
  const t = limitar(c, 0, 1) * 2;
  const i = Math.min(Math.floor(t), 1);
  const u = t - i;
  const [a, b] = [pontos[i], pontos[i + 1]];
  return `rgb(${Math.round(a[0] + (b[0] - a[0]) * u)},${Math.round(a[1] + (b[1] - a[1]) * u)},${Math.round(a[2] + (b[2] - a[2]) * u)})`;
}

/** Anda um passo de `v` em direção a `alvo` (suaviza as mudanças de forma). */
export const aproximar = (v: number, alvo: number, k = 0.14) => (Math.abs(alvo - v) < 0.0005 ? alvo : v + (alvo - v) * k);

/** Menor diferença entre dois ângulos, em graus (−180..180). */
export const difAngulo = (de: number, para: number) => ((((para - de) % 360) + 540) % 360) - 180;

/** Giro ao vivo: a nutricionista manda o ângulo, o paciente acompanha. */
const ouvintesGiro = new Set<(g: number) => void>();
export const canalGiro = {
  emitir: (g: number) => ouvintesGiro.forEach((f) => f(g)),
  ouvir: (f: (g: number) => void) => { ouvintesGiro.add(f); return () => { ouvintesGiro.delete(f); }; },
};
