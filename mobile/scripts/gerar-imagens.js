/**
 * Gera os ícones do app, as imagens do mascote no widget (a partir de assets/mascote) e os céus
 * do widget, para o personagem ser um só em todo lugar. Uso: node scripts/gerar-imagens.js (precisa do Google Chrome).
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const raiz = path.join(__dirname, "..");
/** Imagem de uma pose (assets/mascote), embutida para o Chrome não depender de acesso a arquivos. */
const pose = (nome) => `data:image/png;base64,${fs.readFileSync(path.join(raiz, `assets/mascote/${nome}.png`)).toString("base64")}`;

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
const centrado = (conteudo, fundo) =>
  `<div style="width:1024px;height:1024px;display:flex;align-items:center;justify-content:center;background:${fundo}">${conteudo}</div>`;

// Ícone: o rosto com as folhas, de perto (recorte x 150–650, y 30–530 do quadro de 800).
png("assets/icon.png", 1024, 1024,
  `<div style="width:1024px;height:1024px;position:relative;overflow:hidden;background:radial-gradient(circle at 50% 35%, #B9EE86, #2F8F57)">
   <img src="${pose("feliz")}" style="position:absolute;width:1638px;height:1638px;left:-307px;top:-61px"></div>`);
// O Android recorta as bordas do ícone adaptativo: o personagem inteiro fica na área central.
png("assets/adaptive-icon.png", 1024, 1024, centrado(`<img src="${pose("feliz")}" style="width:760px;height:760px">`, "transparent"));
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
  // Quadro largo do widget: o personagem no meio, da ponta das folhas até os tênis.
  png(`${widget}/mascote_${humor}.png`, 400, 248,
    `<div style="width:400px;height:248px;position:relative;overflow:hidden"><img src="${pose(humor)}" style="position:absolute;width:262px;height:262px;left:69px;top:-12px"></div>`);
}
// Céus do widget, um por período do dia (ver src/widgets/AguaWidget.tsx). O Android corta as bordas
// conforme o tamanho do widget, então sol e lua ficam um pouco para dentro; o meio é do texto e do mascote.
const ceu = (cores, cena) => `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="320" viewBox="0 0 480 320">
  <defs><linearGradient id="c" x1="0" y1="0" x2="0" y2="1">${cores.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join("")}</linearGradient>
  <radialGradient id="halo"><stop offset="0" stop-color="#FFF3B0" stop-opacity=".95"/><stop offset=".4" stop-color="#FFD66B" stop-opacity=".45"/><stop offset="1" stop-color="#FFB347" stop-opacity="0"/></radialGradient>
  <radialGradient id="luar"><stop offset="0" stop-color="#CFE0FF" stop-opacity=".55"/><stop offset="1" stop-color="#CFE0FF" stop-opacity="0"/></radialGradient>
  <mask id="lua"><rect width="480" height="320" fill="black"/><circle cx="74" cy="148" r="38" fill="white"/><circle cx="93" cy="135" r="34" fill="black"/></mask></defs>
  <rect width="480" height="320" fill="url(#c)"/>${cena}</svg>`;
const nuvem = (x, y, e, cor, op) => `<g transform="translate(${x} ${y}) scale(${e})" fill="${cor}" opacity="${op}"><ellipse cx="0" cy="12" rx="52" ry="17"/><circle cx="-18" cy="4" r="19"/><circle cx="12" cy="-3" r="26"/><circle cx="34" cy="8" r="15"/></g>`;
const estrela = (x, y, r, op) => r > 3
  ? `<path d="M${x} ${y - r * 2} Q${x} ${y} ${x + r * 2} ${y} Q${x} ${y} ${x} ${y + r * 2} Q${x} ${y} ${x - r * 2} ${y} Q${x} ${y} ${x} ${y - r * 2} Z" fill="#FFF6CF" opacity="${op}"/>`
  : `<circle cx="${x}" cy="${y}" r="${r}" fill="#FFFFFF" opacity="${op}"/>`;
// Sorteio com semente fixa: as estrelas caem sempre nos mesmos lugares.
let semente = 7;
const sorte = () => (semente = (semente * 16807) % 2147483647) / 2147483647;
const estrelas = Array.from({ length: 90 }, () => estrela(Math.round(sorte() * 480), Math.round(sorte() * 250), Math.round((0.7 + sorte() * 1.3) * 10) / 10, Math.round((0.35 + sorte() * 0.6) * 100) / 100)).join("")
  + [[60, 40], [178, 56], [402, 62], [436, 168], [340, 28], [38, 190]].map(([x, y]) => estrela(x, y, 4.5, 0.95)).join("");
const CEUS = {
  manha: ceu([[0, "#6EC3FF"], [0.6, "#BDE7FF"], [1, "#FFF1CC"]],
    `<circle cx="88" cy="138" r="92" fill="url(#halo)"/><circle cx="88" cy="138" r="34" fill="#FFD84D"/>
     ${nuvem(392, 96, 1.05, "#FFFFFF", 0.95)}${nuvem(150, 62, 0.62, "#FFFFFF", 0.8)}${nuvem(440, 196, 0.7, "#FFFFFF", 0.75)}
     <path d="M0 262 C80 224 150 232 232 266 C310 298 390 222 480 248 L480 320 L0 320 Z" fill="#8FD17A"/>
     <path d="M0 292 C110 262 190 304 300 292 C380 283 430 262 480 276 L480 320 L0 320 Z" fill="#4FA85C"/>`),
  tarde: ceu([[0, "#3B2A6B"], [0.34, "#8E3F86"], [0.62, "#E8643F"], [0.84, "#FFA53C"], [1, "#FFD873"]],
    `<circle cx="96" cy="250" r="150" fill="url(#halo)"/><circle cx="96" cy="250" r="48" fill="#FFE58A"/>
     ${[[236, 240, 150], [258, 262, 110], [274, 66, 70]].map(([y, x, w]) => `<rect x="${x === 66 ? 300 : x - w / 2}" y="${y}" width="${w}" height="6" rx="3" fill="#FFC2A0" opacity=".45"/>`).join("")}
     ${nuvem(386, 108, 1.1, "#FF8F7A", 0.7)}${nuvem(190, 70, 0.6, "#C7639C", 0.75)}
     <path d="M366 52 q9 -9 18 0 q9 -9 18 0 M410 76 q7 -7 14 0 q7 -7 14 0" stroke="#2A1540" stroke-width="3" fill="none" stroke-linecap="round"/>
     <path d="M0 268 C70 248 140 272 220 282 C300 292 380 236 480 254 L480 320 L0 320 Z" fill="#5A2552"/>
     <path d="M0 296 C120 276 200 308 320 298 C400 291 440 280 480 288 L480 320 L0 320 Z" fill="#2E1433"/>`),
  noite: ceu([[0, "#070B24"], [0.6, "#16245A"], [1, "#32457F"]],
    `${estrelas}<circle cx="74" cy="148" r="84" fill="url(#luar)"/><rect width="480" height="320" fill="#FFF4C2" mask="url(#lua)"/>
     <path d="M0 266 C80 236 160 250 240 274 C320 298 400 232 480 250 L480 320 L0 320 Z" fill="#14204A"/>
     <path d="M0 296 C110 270 200 306 310 294 C390 286 440 268 480 278 L480 320 L0 320 Z" fill="#0A1030"/>`),
};
for (const [nome, svg] of Object.entries(CEUS)) png(`${widget}/ceu_${nome}.png`, 480, 320, svg);
try {
  fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
} catch {
  // o Chrome ainda soltando arquivos: o sistema limpa a pasta temporária depois
}
