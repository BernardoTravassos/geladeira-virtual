import { calcularMetaAguaMl, calcularMetas, type PerfilApi } from "./nutricao";

/**
 * Corpo 3D da reunião: uma ILUSTRAÇÃO (não é exame). O nutricionista deixa o
 * modelo parecido com o paciente (biotipo, formato, ajustes por região) e depois
 * simula a rotina (comida, água, proteína, treinos, adesão) ao longo dos dias.
 * Aqui é conta pura, sem tela; o desenho fica em components/reuniao/corpo3dHtml.ts.
 */

export type Regiao = "cabeca" | "ombros" | "peito" | "costas" | "bracos" | "abdomen" | "quadril" | "gluteos" | "coxas" | "pernas";

export const REGIOES: { id: Regiao; nome: string }[] = [
  { id: "cabeca", nome: "Rosto e pescoço" },
  { id: "ombros", nome: "Ombros" },
  { id: "peito", nome: "Peito" },
  { id: "costas", nome: "Costas" },
  { id: "bracos", nome: "Braços" },
  { id: "abdomen", nome: "Barriga e cintura" },
  { id: "quadril", nome: "Quadril" },
  { id: "gluteos", nome: "Glúteos" },
  { id: "coxas", nome: "Coxas" },
  { id: "pernas", nome: "Panturrilhas" },
];
export const nomeDaRegiao = (id?: string | null) => REGIOES.find((r) => r.id === id)?.nome ?? "";

export type Biotipo = "ecto" | "meso" | "endo";
export const BIOTIPOS: { id: Biotipo; nome: string; dica: string }[] = [
  { id: "ecto", nome: "Ectomorfo", dica: "magro, estreito" },
  { id: "meso", nome: "Mesomorfo", dica: "atlético" },
  { id: "endo", nome: "Endomorfo", dica: "largo, acumula fácil" },
];
export type Formato = "retangulo" | "ampulheta" | "pera" | "maca" | "triangulo";
export const FORMATOS: { id: Formato; nome: string }[] = [
  { id: "retangulo", nome: "Retângulo" },
  { id: "ampulheta", nome: "Ampulheta" },
  { id: "pera", nome: "Pera" },
  { id: "maca", nome: "Maçã" },
  { id: "triangulo", nome: "Triângulo invertido" },
];
export type Cabelo = "sem" | "curto" | "medio" | "longo";
export const CABELOS: { id: Cabelo; nome: string }[] = [
  { id: "sem", nome: "Sem" }, { id: "curto", nome: "Curto" }, { id: "medio", nome: "Médio" }, { id: "longo", nome: "Longo" },
];
export const PELES = ["#F3CDB0", "#E0AC86", "#C2865F", "#94603F", "#633E2A"];

/** O que faz o modelo se parecer com a pessoa. É o que fica salvo no prontuário. */
export type ModeloCorpo = {
  biotipo: Biotipo;
  formato: Formato;
  /** −5 a +5 */
  ombros: number; cintura: number; quadril: number; pernas: number;
  /** Ajuste fino por região: gordura (g) e músculo (m), de −5 a +5. */
  regioes: Partial<Record<Regiao, { g?: number; m?: number }>>;
  pele: number;
  cabelo?: Cabelo;
};
export const MODELO_INICIAL: ModeloCorpo = { biotipo: "meso", formato: "retangulo", ombros: 0, cintura: 0, quadril: 0, pernas: 0, regioes: {}, pele: 1 };

export type Treino = "musculacao" | "cardio" | "hiit" | "natacao" | "pilates" | "caminhada";
export const TREINOS: { id: Treino; nome: string; icone: string; met: number; musculo: Partial<Record<Regiao, number>> }[] = [
  { id: "musculacao", nome: "Musculação", icone: "award", met: 5, musculo: {} }, // as regiões vêm do foco
  { id: "cardio", nome: "Corrida / bike", icone: "wind", met: 8, musculo: { coxas: 0.2, pernas: 0.25, gluteos: 0.15 } },
  { id: "hiit", nome: "HIIT / funcional", icone: "zap", met: 8.5, musculo: { coxas: 0.45, gluteos: 0.4, abdomen: 0.4, ombros: 0.3, bracos: 0.25, peito: 0.2, costas: 0.2, pernas: 0.25 } },
  { id: "natacao", nome: "Natação", icone: "droplet", met: 7, musculo: { costas: 0.6, ombros: 0.6, bracos: 0.4, peito: 0.35, abdomen: 0.2, coxas: 0.2 } },
  { id: "pilates", nome: "Pilates / yoga", icone: "sun", met: 3, musculo: { abdomen: 0.45, gluteos: 0.3, costas: 0.25, coxas: 0.2 } },
  { id: "caminhada", nome: "Caminhada", icone: "navigation", met: 3.5, musculo: { pernas: 0.1, coxas: 0.08 } },
];
export type Foco = "todo" | "superiores" | "inferiores" | "gluteos";
export const FOCOS: { id: Foco; nome: string; musculo: Partial<Record<Regiao, number>> }[] = [
  { id: "todo", nome: "Corpo todo", musculo: { peito: 0.8, costas: 0.8, ombros: 0.8, bracos: 0.8, coxas: 0.8, gluteos: 0.8, pernas: 0.5, abdomen: 0.4 } },
  { id: "superiores", nome: "Superiores", musculo: { peito: 1.2, costas: 1.2, ombros: 1.2, bracos: 1.2, abdomen: 0.3, coxas: 0.2 } },
  { id: "inferiores", nome: "Inferiores", musculo: { coxas: 1.3, gluteos: 1.1, pernas: 0.9, abdomen: 0.3, costas: 0.2 } },
  { id: "gluteos", nome: "Glúteos e core", musculo: { gluteos: 1.6, coxas: 0.8, abdomen: 0.8, costas: 0.3 } },
];
export type Semana = Partial<Record<Treino, number>>;

/** O que o nutricionista ajusta e o paciente vê ao vivo. */
export type EstadoCorpo = {
  auto: boolean;
  giro: number;
  modelo: ModeloCorpo;
  /** Cenário. Sem valor = o que o paciente já tem hoje. */
  kcal?: number;
  aguaMl?: number;
  proteina?: number; // g por kg
  treinos?: Semana;
  foco: Foco;
  /** Parte dos dias em que o plano é seguido (0 a 1). */
  adesao: number;
  /** Quantos dias para frente (0 = hoje). */
  dias: number;
  comparar: boolean;
  mapa: boolean;
  regiao?: Regiao | null;
  marcas: Regiao[];
};

export const CORPO_INICIAL: EstadoCorpo = { auto: true, giro: 20, modelo: MODELO_INICIAL, foco: "todo", adesao: 0.85, dias: 0, comparar: false, mapa: false, marcas: [] };

/** Estados antigos ou incompletos (vindos do canal de dados ou do servidor) ganham os padrões. */
export const completarCorpo = (e?: Partial<EstadoCorpo> | null): EstadoCorpo => ({ ...CORPO_INICIAL, ...e, modelo: { ...MODELO_INICIAL, ...e?.modelo } });

const limitar = (v: number, a: number, b: number) => Math.min(Math.max(v, a), b);
const num = (v: unknown, padrao: number) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : padrao; };

export type Base = {
  peso: number; altura: number; idade: number; masculino: number; // 0 = feminino, 1 = masculino
  gorduraPct: number;
  gastoKcal: number; metaKcal: number; metaAguaMl: number; treinoDias: number; minutosTreino: number;
  /** Suposição para "hoje": metade musculação, metade corrida/bike (o perfil não diz o tipo). */
  treinos: Semana;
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
  const dias = limitar(Number(perfil?.dias_treino) || 0, 0, 7);
  return {
    peso, altura, idade, masculino,
    gorduraPct: limitar(informada >= 3 && informada <= 60 ? informada : estimada, 5, 55),
    gastoKcal: metas.detalhes.gastoTotal, metaKcal: metas.calorias, metaAguaMl: calcularMetaAguaMl(perfil),
    treinoDias: dias, minutosTreino: num(perfil?.minutos_treino, 45),
    treinos: { musculacao: Math.ceil(dias / 2), cardio: Math.floor(dias / 2) },
  };
}

/** Gasto médio por dia com os treinos da semana. */
const gastoTreinos = (s: Semana, minutos: number, peso: number) =>
  TREINOS.reduce((t, x) => t + ((s[x.id] ?? 0) * (x.met - 1) * peso * (minutos / 60)) / 7, 0);

export type Projecao = {
  peso: number; deltaKg: number; gordaKg: number; magraKg: number; deltaGordaKg: number; deltaMagraKg: number;
  gorduraPct: number; imc: number; aguaCorpoL: number; aguaCorpoPct: number;
  balancoKcal: number; hidratacao: number;
  /** A simulação bateu no piso de peso saudável (IMC 18,5) e parou ali. */
  noPiso: boolean;
  /** Músculo ganho com treino, por região (0 a ~1). */
  estimulo: Record<Regiao, number>;
};

const zeros = () => Object.fromEntries(REGIOES.map((r) => [r.id, 0])) as Record<Regiao, number>;

/**
 * Simula dia a dia: 7.700 kcal por kg, gasto que acompanha o peso, músculo que
 * depende de treino de força e proteína, e cada vez mais lento com o tempo.
 */
export function projetar(base: Base, e: Partial<EstadoCorpo>): Projecao {
  const dias = e.dias ?? 0;
  const adesao = e.adesao ?? 1;
  const semana = e.treinos ?? base.treinos;
  const kcal = e.kcal ?? base.metaKcal;
  const agua = e.aguaMl ?? base.metaAguaMl;
  const proteina = e.proteina ?? 1.6;
  const foco = FOCOS.find((f) => f.id === (e.foco ?? "todo"))!;
  const alt2 = (base.altura / 100) ** 2;

  // estímulo de músculo por região, comparado com a rotina de hoje
  const estimuloDe = (s: Semana) => {
    const r = zeros();
    for (const t of TREINOS) {
      const vezes = Math.min(s[t.id] ?? 0, 5);
      const mapa = t.id === "musculacao" ? foco.musculo : t.musculo;
      for (const [k, v] of Object.entries(mapa)) r[k as Regiao] += (v as number) * (vezes / 4);
    }
    return r;
  };
  const novo = estimuloDe(semana), atual = estimuloDe(base.treinos);
  const forca = Math.min((semana.musculacao ?? 0) / 3 + (semana.hiit ?? 0) / 8 + (semana.natacao ?? 0) / 10 + (semana.pilates ?? 0) / 14, 1.2);
  const fatorProteina = limitar((proteina - 0.8) / 0.8, 0.15, 1.15);
  const extraTreino = gastoTreinos(semana, base.minutosTreino, base.peso) - gastoTreinos(base.treinos, base.minutosTreino, base.peso);

  let gorda = (base.peso * base.gorduraPct) / 100;
  let magra = base.peso - gorda;
  const gorda0 = gorda, magra0 = magra;
  const piso = Math.min(18.5 * alt2, base.peso);
  let noPiso = false;
  let balanco = 0;
  const balancoDia = (peso: number) => (kcal - (base.gastoKcal + extraTreino + (peso - base.peso) * 14)) * adesao;
  balanco = balancoDia(base.peso);

  for (let d = 0; d < dias; d++) {
    const peso = gorda + magra;
    balanco = balancoDia(peso);
    if (peso <= piso && balanco < 0) { noPiso = true; break; }
    const total = balanco / 7700;
    // músculo novo: até ~0,9 kg/mês no começo; déficit grande atrapalha
    const ganho = 0.03 * forca * fatorProteina * adesao * limitar(1 + balanco / 700, 0.1, 1.15) * Math.exp(-d / 240);
    // parte do peso perdido que sai da massa magra
    const perdaMagra = total < 0 ? total * limitar(0.36 - 0.1 * forca - 0.06 * fatorProteina, 0.14, 0.36) : total * 0.2;
    const dMagra = ganho + perdaMagra;
    magra += dMagra;
    gorda = Math.max(gorda + total - dMagra, base.peso * 0.04);
  }

  const tempo = 1 - Math.exp(-(dias * adesao) / 120);
  const estimulo = zeros();
  for (const r of REGIOES) estimulo[r.id] = (novo[r.id] - atual[r.id]) * tempo * fatorProteina;

  const peso = gorda + magra;
  const hidratacao = limitar(agua / Math.max(base.metaAguaMl, 1), 0, 1.6);
  const ajusteHid = hidratacao >= 1 ? 1 + Math.min(hidratacao - 1, 0.3) * 0.02 : 1 - (1 - hidratacao) * 0.06;
  const aguaCorpoL = magra * 0.73 * ajusteHid;
  return {
    peso, deltaKg: peso - base.peso, gordaKg: gorda, magraKg: magra, deltaGordaKg: gorda - gorda0, deltaMagraKg: magra - magra0,
    gorduraPct: (gorda / peso) * 100, imc: peso / alt2, aguaCorpoL, aguaCorpoPct: (aguaCorpoL / peso) * 100,
    balancoKcal: balanco, hidratacao, noPiso, estimulo,
  };
}

/* ───────────────────────── parâmetros do desenho ───────────────────────── */

/** O que o desenho 3D precisa. g = gordura e m = músculo de cada região. */
export type Forma = {
  sexo: number;
  g: Record<Regiao, number>;
  m: Record<Regiao, number>;
  ombros: number; cintura: number; quadril: number; pernas: number;
  inchaco: number;
};

const POR_BIOTIPO: Record<Biotipo, { g: number; m: number; osso: number; pernas: number }> = {
  ecto: { g: -0.12, m: -0.3, osso: -0.07, pernas: 0.025 },
  meso: { g: 0, m: 0.06, osso: 0.01, pernas: 0 },
  endo: { g: 0.12, m: 0, osso: 0.07, pernas: -0.02 },
};
/** ombros, cintura, quadril (soma à largura) e para onde a gordura vai. */
const POR_FORMATO: Record<Formato, { ombros: number; cintura: number; quadril: number; dist: Partial<Record<Regiao, number>> }> = {
  retangulo: { ombros: 0, cintura: 0.08, quadril: -0.03, dist: {} },
  ampulheta: { ombros: 0.06, cintura: -0.2, quadril: 0.14, dist: { abdomen: 0.7, quadril: 1.25, peito: 1.35 } },
  pera: { ombros: -0.12, cintura: -0.08, quadril: 0.22, dist: { quadril: 1.6, gluteos: 1.6, coxas: 1.55, abdomen: 0.6, peito: 0.7, bracos: 0.8 } },
  maca: { ombros: 0.03, cintura: 0.2, quadril: -0.07, dist: { abdomen: 1.75, costas: 1.3, coxas: 0.55, gluteos: 0.65, quadril: 0.8 } },
  triangulo: { ombros: 0.2, cintura: -0.06, quadril: -0.13, dist: { peito: 1.2, abdomen: 1, coxas: 0.7, gluteos: 0.7 } },
};
/** Quanto cada região costuma acumular gordura (homem, mulher). */
const ACUMULO: Record<Regiao, [number, number]> = {
  cabeca: [0.4, 0.35], ombros: [0.5, 0.45], peito: [0.7, 0.7], costas: [0.75, 0.65], bracos: [0.65, 0.8],
  abdomen: [1.35, 1], quadril: [0.85, 1.25], gluteos: [0.8, 1.2], coxas: [0.7, 1.2], pernas: [0.45, 0.6],
};

export function formaDoCorpo(base: Base, modelo: ModeloCorpo, p: Projecao): Forma {
  const sexo = base.masculino;
  const bio = POR_BIOTIPO[modelo.biotipo];
  const fmt = POR_FORMATO[modelo.formato];
  const alt2 = (base.altura / 100) ** 2;
  const refGordura = 28 - 10 * sexo;
  const adip = limitar((p.gorduraPct - refGordura) / 13, -0.9, 2.2);
  const ffmi = p.magraKg / alt2;
  const imc = p.peso / alt2;
  const musc = limitar((ffmi - (16.5 + sexo * 3.8) - 0.3 * Math.max(0, imc - 23)) / 4, -0.8, 1.2);
  // ganho de músculo desde hoje, que o estímulo de cada região reparte
  const dMagra = p.deltaMagraKg / 4;
  const g = zeros(), m = zeros();
  for (const { id } of REGIOES) {
    const acumulo = ACUMULO[id][sexo >= 0.5 ? 0 : 1];
    const dist = fmt.dist[id] ?? 1;
    const aj = modelo.regioes[id];
    g[id] = limitar(adip * acumulo * (adip > 0 ? dist : 1) + bio.g + (aj?.g ?? 0) * 0.22, -0.9, 2.6);
    m[id] = limitar(musc + bio.m + dMagra + p.estimulo[id] * 0.7 + (aj?.m ?? 0) * 0.24, -1, 2.2);
  }
  return {
    sexo, g, m,
    ombros: bio.osso + fmt.ombros + modelo.ombros * 0.03,
    cintura: bio.osso * 0.6 + fmt.cintura + modelo.cintura * 0.04,
    quadril: bio.osso * 0.6 + fmt.quadril + modelo.quadril * 0.035,
    pernas: bio.pernas + modelo.pernas * 0.012,
    inchaco: p.hidratacao < 1 ? -(1 - p.hidratacao) * 0.5 : Math.min(p.hidratacao - 1, 0.5) * 0.25,
  };
}

/** Menor diferença entre dois ângulos, em graus (−180..180). */
export const difAngulo = (de: number, para: number) => ((((para - de) % 360) + 540) % 360) - 180;

/** Giro ao vivo: a nutricionista manda o ângulo, o paciente acompanha. */
const ouvintesGiro = new Set<(g: number) => void>();
export const canalGiro = {
  emitir: (g: number) => ouvintesGiro.forEach((f) => f(g)),
  ouvir: (f: (g: number) => void) => { ouvintesGiro.add(f); return () => { ouvintesGiro.delete(f); }; },
};
