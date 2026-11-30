/**
 * Gera os ícones do app e as imagens do mascote no widget a partir de src/components/Logo.tsx,
 * para o personagem ser um só em todo lugar. Uso: node scripts/gerar-imagens.js (precisa do Google Chrome).
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const ts = require("typescript");

const raiz = path.join(__dirname, "..");
const codigo = fs.readFileSync(path.join(raiz, "src/components/Logo.tsx"), "utf8");
const js = ts.transpileModule(codigo, { compilerOptions: { module: 1, jsx: 2, target: 7 } }).outputText;

// Troca os componentes do react-native-svg por elementos SVG comuns.
const React = { createElement: (tipo, props, ...filhos) => ({ tipo, props: props || {}, filhos }) };
const tags = { default: "svg", __esModule: true, Circle: "circle", Defs: "defs", Ellipse: "ellipse", G: "g", LinearGradient: "linearGradient", Path: "path", Rect: "rect", Stop: "stop" };
const logo = {};
new Function("require", "exports", "React", js)((m) => (m === "react" ? { ...React, default: React, __esModule: true } : tags), logo, React);

const kebab = (k) => (["viewBox"].includes(k) ? k : k.replace(/[A-Z]/g, (l) => "-" + l.toLowerCase()));
function texto(n) {
  if (Array.isArray(n)) return n.map(texto).join("");
  if (!n || !n.tipo) return "";
  const filhos = n.filhos.length ? n.filhos : n.props.children;
  if (typeof n.tipo === "function") return texto(n.tipo({ ...n.props, children: filhos }));
  const attrs = Object.entries(n.props)
    .filter(([k, v]) => k !== "children" && k !== "key" && v !== undefined)
    .map(([k, v]) => `${kebab(k)}="${v}"`)
    .join(" ");
  return `<${n.tipo} ${n.tipo === "svg" ? 'xmlns="http://www.w3.org/2000/svg" ' : ""}${attrs}>${texto(filhos)}</${n.tipo}>`;
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "geladeira-img-"));
function png(destino, largura, altura, html) {
  const pagina = path.join(tmp, "p.html");
  fs.writeFileSync(pagina, `<body style="margin:0;overflow:hidden">${html}</body>`);
  const saida = path.join(raiz, destino);
  fs.rmSync(saida, { force: true });
  // Algumas versões do Chrome gravam a imagem e não encerram: o prazo curto encerra e o arquivo é conferido.
  spawnSync("google-chrome", [
    "--headless=new", "--no-first-run", "--no-default-browser-check", "--disable-gpu", "--hide-scrollbars", `--user-data-dir=${path.join(tmp, "chrome")}`,
    "--default-background-color=00000000", "--force-device-scale-factor=1", `--window-size=${largura},${altura}`,
    `--screenshot=${saida}`, `file://${pagina}`,
  ], { stdio: "ignore", timeout: 25000, killSignal: "SIGKILL" });
  if (!fs.existsSync(saida)) throw new Error(`O Chrome não gerou ${destino}`);
  console.log(destino);
}
const desenho = (props) => texto(logo.default(props));
const centrado = (conteudo, fundo) =>
  `<div style="width:1024px;height:1024px;display:flex;align-items:center;justify-content:center;background:${fundo}">${conteudo}</div>`;

png("assets/icon.png", 1024, 1024, centrado(desenho({ tamanho: 880 }), "radial-gradient(circle at 50% 35%, #2F8F57, #123D26)"));
// O Android recorta as bordas do ícone adaptativo: o personagem fica na área central.
png("assets/adaptive-icon.png", 1024, 1024, centrado(desenho({ tamanho: 640 }), "transparent"));
// Ícone temático do Android: só a transparência conta, então o rosto e a divisória são recortes.
const silhueta = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="640" viewBox="0 0 100 100">
  <mask id="m"><rect width="100" height="100" fill="white"/><g fill="black">
    <rect x="20" y="43" width="60" height="3"/><ellipse cx="38" cy="61" rx="6.5" ry="8"/><ellipse cx="59" cy="61" rx="6.5" ry="8"/>
    <path d="M40 74 Q48.5 77 57 74 Q55.5 85 48.5 85 Q41.5 85 40 74 Z"/></g></mask>
  <g mask="url(#m)"><rect x="22" y="22" width="56" height="70" rx="18"/><rect x="30" y="87" width="13" height="9" rx="4"/><rect x="57" y="87" width="13" height="9" rx="4"/></g>
  <path d="M47 20 C37 20 30 15 29 5 C40 4 47 10 47 20 Z M51 20 C48 6 61 0 76 2.5 C76 16 65 24 51 20 Z"/></svg>`;
png("assets/adaptive-monochrome.png", 1024, 1024, centrado(silhueta, "transparent"));

const widget = "modules/widget-agua/android/src/main/res/drawable-nodpi";
for (const humor of ["feliz", "triste", "sede", "festa"]) {
  png(`${widget}/mascote_${humor}.png`, 400, 248, desenho({ humor, tamanho: 248, largura: 400, recorte: "-20 0 140 86.8" }));
}
// Versões vetoriais dos ícones, para usar fora do app.
fs.writeFileSync(path.join(raiz, "assets/icon.svg"), desenho({ tamanho: 1024 }));
fs.writeFileSync(path.join(raiz, "assets/adaptive-foreground.svg"), desenho({ tamanho: 1024 }));
fs.rmSync(path.join(raiz, "assets/adaptive-monochrome.svg"), { force: true });
try {
  fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
} catch {
  // o Chrome ainda soltando arquivos: o sistema limpa a pasta temporária depois
}
