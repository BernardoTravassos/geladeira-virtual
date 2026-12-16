#!/usr/bin/env python3
"""
Gera src/components/reuniao/corpo3dDados.ts: o corpo humano da reunião.

Os modelos, morfismos, texturas e cabelos são do MakeHuman, liberados em CC0
(domínio público, uso comercial permitido):
  - https://github.com/makehumancommunity/mpfb2  (base.obj, targets, pesos; ver LICENSE.ASSETS.md)
  - https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip

Uso:  python3 scripts/gerar-corpo3d.py <pasta mpfb2> <pasta do zip extraído>
Precisa só de Python 3 e Pillow. Não faz parte do app: roda uma vez, na máquina.
"""
import base64, gzip, io, json, math, struct, sys
from pathlib import Path
from PIL import Image

mpfb, assets = Path(sys.argv[1]) / "src/mpfb/data", Path(sys.argv[2])
saida = Path(__file__).resolve().parent.parent / "src/components/reuniao/corpo3dDados.ts"

# ── malha base ──
V, VT, grupos, g = [], [], {}, None
for l in open(mpfb / "3dobjs/base.obj"):
    p = l.split()
    if not p: continue
    if p[0] == "v": V.append(tuple(map(float, p[1:4])))
    elif p[0] == "vt": VT.append((float(p[1]), float(p[2])))
    elif p[0] == "g": g = p[1]
    elif p[0] == "f":
        grupos.setdefault(g, []).append([tuple(int(x) - 1 for x in c.split("/")[:2]) for c in p[1:]])
corpo = grupos["body"]
do_corpo = sorted({v for f in corpo for v, _ in f})
def centro_grupo(nome): return sorted({v for f in grupos[nome] for v, _ in f})
juntas = {k: centro_grupo(f"joint-{k}") for k in ("l-shoulder", "r-shoulder", "l-hand", "r-hand", "l-upper-leg", "r-upper-leg")}

# ── cabelo, olhos e sobrancelha (se ajustam à cabeça pelos vértices da malha base) ──
def ler_mhclo(pasta, nome):
    refs, escala, lendo = [], {}, False
    for l in open(assets / pasta / f"{nome}.mhclo"):
        p = l.split()
        if not p or p[0].startswith("#"): continue
        if p[0] in ("x_scale", "y_scale", "z_scale"): escala[p[0][0]] = (int(p[1]), int(p[2]), float(p[3]))
        elif p[0] == "verts": lendo = True
        elif lendo and p[0] != "material":
            if len(p) == 1 and p[0].isdigit(): refs.append((int(p[0]),) * 3 + (1.0, 0.0, 0.0, 0.0, 0.0, 0.0))
            elif len(p) >= 9: refs.append(tuple(int(x) for x in p[:3]) + tuple(float(x) for x in p[3:9]))
            else: lendo = False
    vs, uvs, faces = [], [], []
    for l in open(assets / pasta / f"{nome}.obj"):
        p = l.split()
        if not p: continue
        if p[0] == "v": vs.append(p)
        elif p[0] == "vt": uvs.append((float(p[1]), float(p[2])))
        elif p[0] == "f": faces.append([tuple(int(x) - 1 for x in c.split("/")[:2]) for c in p[1:]])
    assert len(refs) == len(vs), (nome, len(refs), len(vs))
    return refs, escala, uvs, faces

PECAS = {
    "curto": ("hair/short04", "short04", "short04_diffuse.png"),
    "medio": ("hair/bob02", "bob02", "bob02_diffuse.png"),
    "longo": ("hair/long01", "long01", "long01_diffuse.png"),
    "olhos": ("eyes/low-poly", "low-poly", None),
    "sobrancelha": ("eyebrows/eyebrow001", "eyebrow001", "eyebrow001.png"),
}
pecas = {k: ler_mhclo(p, n) for k, (p, n, _) in PECAS.items()}

usados = set(do_corpo)
for js in juntas.values(): usados.update(js)
for refs, escala, _, _ in pecas.values():
    for r in refs: usados.update(r[:3])
    for a, b, _ in escala.values(): usados.update((a, b))
usados = sorted(usados)
novo = {v: i for i, v in enumerate(usados)}
assert len(usados) < 65536

# vértices de desenho: um por par (posição, uv), por causa das emendas da textura
def malha(faces, uvs, mapa):
    chave, pos, uv, tri = {}, [], [], []
    for f in faces:
        ids = []
        for v, t in f:
            k = (v, t)
            if k not in chave:
                chave[k] = len(pos); pos.append(mapa(v)); uv.append(uvs[t])
            ids.append(chave[k])
        for i in range(1, len(ids) - 1): tri += [ids[0], ids[i], ids[i + 1]]
    return pos, uv, tri

def b64(fmt, vals): return base64.b64encode(struct.pack(f"<{len(vals)}{fmt}", *vals)).decode()
def empacotar(m):
    pos, uv, tri = m
    return {"p": b64("H", pos), "uv": b64("H", [min(65535, max(0, round(c * 65535))) for t in uv for c in t]), "t": b64("H", tri)}

# ── morfismos ──
T = mpfb / "targets"
def ler(rel):
    d = {}
    for l in gzip.open(T / f"{rel}.target.gz", "rt"):
        p = l.split()
        if len(p) == 4 and not p[0].startswith("#"): d[int(p[0])] = tuple(map(float, p[1:]))
    return d
def somar(*rels):
    d = {}
    for rel in rels:
        for k, v in ler(rel).items():
            a = d.get(k, (0, 0, 0)); d[k] = (a[0] + v[0], a[1] + v[1], a[2] + v[2])
    return d
ESCALA = 2000.0
def alvo(d):
    ids, ds = [], []
    for v, xyz in sorted(d.items()):
        if v in novo and max(map(abs, xyz)) > 0.002:
            ids.append(novo[v]); ds += [max(-32767, min(32767, round(c * ESCALA))) for c in xyz]
    return {"i": b64("H", ids), "d": b64("h", ds)}

alvos = {}
for sexo, s in (("male", "m"), ("female", "f")):
    for raca, r in (("caucasian", "c"), ("african", "a")):
        alvos[f"{s}_{r}"] = alvo(ler(f"macrodetails/{raca}-{sexo}-young"))
    for i, mus in enumerate(("minmuscle", "averagemuscle", "maxmuscle")):
        for j, peso in enumerate(("minweight", "averageweight", "maxweight")):
            alvos[f"{s}_{i}{j}"] = alvo(ler(f"macrodetails/universal-{sexo}-young-{mus}-{peso}"))

def par(nome, pasta, base, lados=False):
    for sinal, suf in (("+", "incr"), ("-", "decr")):
        rels = [f"{pasta}/{l}-{base}-{suf}" for l in ("l", "r")] if lados else [f"{pasta}/{base}-{suf}"]
        alvos[nome + sinal] = alvo(somar(*rels))
alvos["mamilo"] = alvo(somar("breast/nipple-point-decr", "breast/nipple-size-decr"))
par("cintura", "torso", "measure-waist-circ")
par("quadrilC", "torso", "measure-hips-circ")
par("quadrilL", "hip", "hip-scale-horiz")
par("ombrosL", "torso", "measure-shoulder-dist")
par("vshape", "torso", "torso-vshape")
par("peitoC", "torso", "measure-bust-circ")
par("peitoM", "torso", "torso-muscle-pectoral")
par("costasM", "torso", "torso-muscle-dorsi")
par("barriga", "stomach", "stomach-pregnant")
par("tonus", "stomach", "stomach-tone")
par("gluteos", "buttocks", "buttocks-volume")
par("coxaC", "legs", "measure-thigh-circ")
par("coxaM", "legs", "upperleg-muscle", True)
par("coxaG", "legs", "upperleg-fat", True)
par("pantC", "legs", "measure-calf-circ")
par("pantM", "legs", "lowerleg-muscle", True)
par("bracoC", "arms", "measure-upperarm-circ")
par("bracoM", "arms", "upperarm-muscle", True)
par("bracoG", "arms", "upperarm-fat", True)
par("ombroM", "arms", "upperarm-shoulder-muscle", True)
par("pescoco", "neck", "measure-neck-circ")
for sinal, suf in (("+", "incr"), ("-", "decr")):
    alvos["pernasH" + sinal] = alvo(somar(f"legs/upperlegs-height-{suf}", f"legs/lowerlegs-height-{suf}"))

# ── por vértice: peso do braço, região, roupa e sombra de contato ──
pesos = json.load(open(mpfb / "rigs/standard/weights.default.json"))["weights"]
braco, perna, osso = {}, {}, {}
for nome, lista in pesos.items():
    base = nome.split(".")[0]
    eh_braco = any(k in base for k in ("upperarm", "lowerarm", "wrist", "finger", "metacarpal"))
    eh_perna = any(k in base for k in ("upperleg", "lowerleg", "foot", "toe"))
    for v, w in lista:
        if eh_perna: perna[v] = perna.get(v, 0) + w
        if eh_braco: braco[v] = braco.get(v, 0) + w
        if w > osso.get(v, (0, ""))[0]: osso[v] = (w, base)

# geometria neutra de cada sexo, só para medir (regiões, roupa, sombra)
def neutro(s, sexo):
    pos = list(V)
    for rel in (f"macrodetails/caucasian-{sexo}-young", f"macrodetails/universal-{sexo}-young-averagemuscle-averageweight"):
        for v, d in ler(rel).items(): pos[v] = tuple(a + b for a, b in zip(pos[v], d))
    return pos
N = {"m": neutro("m", "male"), "f": neutro("f", "female")}

tris = []
for f in corpo:
    ids = [v for v, _ in f]
    for i in range(1, len(ids) - 1): tris.append((ids[0], ids[i], ids[i + 1]))

def normais(P):
    nor = {v: [0.0, 0.0, 0.0] for v in do_corpo}
    for a, b, c in tris:
        u = [P[b][i] - P[a][i] for i in range(3)]; w = [P[c][i] - P[a][i] for i in range(3)]
        n = (u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0])
        for v in (a, b, c):
            for i in range(3): nor[v][i] += n[i]
    for v in nor:
        l = math.sqrt(sum(x * x for x in nor[v])) or 1
        nor[v] = [x / l for x in nor[v]]
    return nor

def oclusao(P):
    """Sombra de contato: quanto há de corpo "na frente" de cada vértice, num raio curto."""
    nor, R, celula = normais(P), 0.75, {}
    for v in do_corpo: celula.setdefault(tuple(int(math.floor(c / R)) for c in P[v]), []).append(v)
    ao = {}
    for v in do_corpo:
        p, n = P[v], nor[v]; k = tuple(int(math.floor(c / R)) for c in p)
        oc = tot = 0.0
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for dz in (-1, 0, 1):
                    for u in celula.get((k[0] + dx, k[1] + dy, k[2] + dz), ()):
                        q = P[u]; a, b, c = q[0] - p[0], q[1] - p[1], q[2] - p[2]
                        d = math.sqrt(a * a + b * b + c * c)
                        if d < 0.02 or d > R: continue
                        peso = 1 - d / R
                        tot += peso; oc += peso * max(0.0, (a * n[0] + b * n[1] + c * n[2]) / d)
        ao[v] = max(0.35, 1 - 1.9 * oc / (tot or 1))
    return ao

REG = ["cabeca", "ombros", "peito", "costas", "bracos", "abdomen", "quadril", "gluteos", "coxas", "pernas"]
def regiao(v, P, altura, chao):
    b = osso.get(v, (0, "root"))[1]; x, y, z = P[v]; h = (y - chao) / altura
    if b.startswith(("head", "neck", "jaw", "eye", "orbicularis", "oris", "tongue", "levator", "temporalis", "risorius", "special")): r = "cabeca"
    elif b.startswith(("clavicle", "shoulder")): r = "ombros"
    elif b.startswith(("upperarm", "lowerarm", "wrist", "finger", "metacarpal")): r = "ombros" if b.startswith("upperarm01") and h > 0.77 else "bracos"
    elif b.startswith(("lowerleg", "foot", "toe")): r = "pernas"
    elif b.startswith("upperleg"): r = "coxas"
    else: r = "abdomen"
    if r in ("abdomen", "coxas") or b.startswith(("breast", "spine", "pelvis", "root")):
        if r != "coxas" or h > 0.47:
            if h >= 0.695: r = "peito" if z > 0.1 else "costas"
            elif h >= 0.575: r = "abdomen" if z > -0.25 else "costas"
            elif h >= 0.47: r = "gluteos" if z < -0.15 else "quadril"
    return REG.index(r)

atributos = {}
for s, P in N.items():
    chao = min(P[v][1] for v in do_corpo); altura = max(P[v][1] for v in do_corpo) - chao
    ao = oclusao(P)
    reg, rep, sombra = [], [], []
    for v in usados:
        x, y, z = P[v]
        rep += [round(c * 30000) for c in (x / altura, (y - chao) / altura, z / altura)]
        reg.append(regiao(v, P, altura, chao) if v in ao else 0)
        sombra.append(round(ao.get(v, 1) * 255))
    atributos[s] = {"reg": b64("B", reg), "rep": b64("h", rep), "ao": b64("B", sombra)}

# ── texturas ──
def uri(im, formato, **kw):
    b = io.BytesIO(); im.save(b, formato, **kw)
    return f"data:image/{formato.lower()};base64," + base64.b64encode(b.getvalue()).decode()
def jpg(rel, lado): return uri(Image.open(assets / rel).convert("RGB").resize((lado, lado), Image.LANCZOS), "JPEG", quality=84)
def png(rel, lado): return uri(Image.open(assets / rel).convert("RGBA").resize((lado, lado), Image.LANCZOS), "WEBP", quality=82)
texturas = {
    "m0": jpg("skins/young_caucasian_male/young_lightskinned_male_diffuse.png", 1024),
    "m1": jpg("skins/young_african_male/young_darkskinned_male_diffuse.png", 1024),
    "f0": jpg("skins/young_caucasian_female/young_lightskinned_female_diffuse.png", 1024),
    "f1": jpg("skins/young_african_female/young_darkskinned_female_diffuse.png", 1024),
    "olhos": png("eyes/materials/brown_eye.png", 256),
}
for k, (pasta, _, tex) in PECAS.items():
    if tex: texturas[k] = png(f"{pasta}/{tex}", 256 if k == "sobrancelha" else 768)

def peca(k):
    refs, escala, uvs, faces = pecas[k]
    m = malha(faces, uvs, lambda v: v)
    r = []
    for ref in refs: r.append([novo[ref[0]], novo[ref[1]], novo[ref[2]], *[round(x, 5) for x in ref[3:]]])
    e = {a: [novo[p], novo[q], d] for a, (p, q, d) in escala.items()}
    return {**empacotar(m), "refs": r, "esc": e}

dados = {
    "n": len(usados), "escala": ESCALA,
    "base": b64("h", [round(c * 1000) for v in usados for c in V[v]]),
    "braco": b64("B", [round(min(1, braco.get(v, 0)) * 255) for v in usados]),
    "perna": b64("B", [round(min(1, perna.get(v, 0)) * 255) for v in usados]),
    "juntas": {k: [novo[v] for v in js] for k, js in juntas.items()},
    "corpo": empacotar(malha(corpo, VT, lambda v: novo[v])),
    "alvos": alvos, "attr": atributos,
    "pecas": {k: peca(k) for k in PECAS},
    "tex": texturas,
}
js = json.dumps(dados, separators=(",", ":"))
saida.write_text("// GERADO por scripts/gerar-corpo3d.py — não editar. Modelos e texturas: MakeHuman, licença CC0.\n"
                 f"export const CORPO_3D_DADOS = {json.dumps(js)};\n")
print(f"{len(usados)} vértices, {len(js) / 1e6:.1f} MB")
