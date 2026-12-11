import { Alimento, normalizar } from "../data/alimentos";

// Primeira regra que casar vence; por isso "pão de queijo" vem antes de "pão".
const REGRAS: [RegExp, string][] = [
  [/cafe com leite|^cafe|\bcafe\b/, "☕"],
  [/pao de queijo|queijo|mussarela|ricota|requeijao|minas|parmesao/, "🧀"],
  [/leite|iogurte|coalhada|vitamina/, "🥛"],
  [/\bovo|omelete|clara|gema/, "🍳"],
  [/bacon/, "🥓"],
  [/presunto|peito de peru|mortadela|salame|blanquet/, "🍖"],
  [/tapioca|crepioca|wrap/, "🫓"],
  [/\bpao|torrada|brioche|croissant/, "🍞"],
  [/biscoito|bolacha|cookie/, "🍪"],
  [/bolo|torta|pudim/, "🍰"],
  [/arroz|risoto/, "🍚"],
  [/feijao|lentilha|grao de bico|ervilha|soja/, "🫘"],
  [/macarrao|espaguete|lasanha|nhoque|talharim/, "🍝"],
  [/batata|mandioca|aipim|inhame|macaxeira|cara/, "🥔"],
  [/frango|peito|coxa|sobrecoxa|peru|galinha/, "🍗"],
  [/carne|bife|picanha|patinho|alcatra|file|acem|costela|maminha|linguica/, "🥩"],
  [/peixe|tilapia|salmao|atum|sardinha|bacalhau|merluza/, "🐟"],
  [/camarao|marisco|lula/, "🍤"],
  [/salada|alface|rucula|agriao|couve|repolho|espinafre/, "🥗"],
  [/tomate/, "🍅"],
  [/cenoura|beterraba/, "🥕"],
  [/brocolis|couve flor|vagem|abobrinha|chuchu/, "🥦"],
  [/pepino|pimentao/, "🥒"],
  [/milho/, "🌽"],
  [/banana/, "🍌"],
  [/\bmaca\b|\bmaca /, "🍎"],
  [/laranja|tangerina|mexerica|bergamota/, "🍊"],
  [/uva|acai/, "🍇"],
  [/morango|cereja|framboesa/, "🍓"],
  [/melancia|melao/, "🍉"],
  [/abacaxi/, "🍍"],
  [/manga/, "🥭"],
  [/abacate/, "🥑"],
  [/limao/, "🍋"],
  [/\bpera\b/, "🍐"],
  [/pessego|nectarina|ameixa|damasco/, "🍑"],
  [/coco/, "🥥"],
  [/kiwi/, "🥝"],
  [/suco/, "🧃"],
  [/refrigerante|cola|guarana|energetico/, "🥤"],
  [/agua/, "💧"],
  [/cerveja|vinho|chopp/, "🍺"],
  [/chocolate|brigadeiro|bombom|paçoca|pacoca/, "🍫"],
  [/sorvete|picole/, "🍨"],
  [/pizza/, "🍕"],
  [/hamburguer|sanduiche|x tudo|lanche/, "🍔"],
  [/salsicha|cachorro quente/, "🌭"],
  [/coxinha|pastel|empada|esfiha|salgado|nugget/, "🥟"],
  [/manteiga|margarina|azeite|oleo/, "🧈"],
  [/\bmel\b|geleia/, "🍯"],
  [/aveia|granola|cereal|musli/, "🥣"],
  [/castanha|amendoim|nozes|amendoa|pasta de amendoim/, "🥜"],
  [/whey|proteina em po|suplemento|scoop/, "🥤"],
  [/sopa|caldo|caldinho/, "🍲"],
];

const PORCATEGORIA: Record<string, string> = {
  carboidratos: "🍚", paes: "🍞", proteinas: "🍗", vegetais: "🥗", frutas: "🍎",
  laticinios: "🥛", doces: "🍬", bebidas: "🥤", gorduras: "🧈", pratos: "🍽️",
};

export function emojiDoAlimento(al: Pick<Alimento, "nome" | "categoria">): string {
  const n = normalizar(al.nome);
  for (const [regra, emoji] of REGRAS) if (regra.test(n)) return emoji;
  return PORCATEGORIA[al.categoria] ?? "🍽️";
}

/** Bebida vai ao lado do prato, não em cima dele. */
export function ehBebida(al: Pick<Alimento, "nome" | "categoria">): boolean {
  if (al.categoria === "bebidas") return true;
  return /^(cafe|suco|agua|cha |leite|vitamina|refrigerante)/.test(normalizar(al.nome));
}
