import React, { useEffect, useMemo, useRef, useState } from "react";
import { PanResponder, ScrollView, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import {
  baseDoPerfil, BIOTIPOS, CABELOS, completarCorpo, FOCOS, formaDoCorpo, FORMATOS, MODELO_INICIAL, nomeDaRegiao, PELES, projetar, TREINOS,
  type EstadoCorpo, type ModeloCorpo, type Regiao,
} from "../../utils/corpo";
import type { PerfilApi } from "../../utils/nutricao";
import { fmtL } from "../../utils/reuniaoDados";
import { HUD, Vidro } from "./hud";
import Corpo3D from "./Corpo3D";

type Props = {
  perfil: PerfilApi | null;
  estado?: EstadoCorpo;
  editavel: boolean;
  ativo: boolean;
  aoMudar?: (patch: Partial<EstadoCorpo>) => void;
  aoGirar?: (graus: number) => void;
  aoSalvarModelo?: (m: ModeloCorpo) => void;
};

type Secao = "modelo" | "regiao" | "rotina";
const MAX_DIAS = 365;
const ATALHOS = [{ d: 0, t: "Hoje" }, { d: 30, t: "1 mês" }, { d: 90, t: "3 meses" }, { d: 180, t: "6 meses" }, { d: 365, t: "1 ano" }];
const dec = (n: number, casas = 1) => n.toLocaleString("pt-BR", { maximumFractionDigits: casas, minimumFractionDigits: casas });
const sinal = (n: number) => `${n > 0.05 ? "+" : n < -0.05 ? "−" : ""}${dec(Math.abs(n))}`;
const nivel = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0");

/** Aba "Corpo": o nutricionista monta o corpo do paciente, mexe em cada região e simula os próximos meses. */
export default function AbaCorpo({ perfil, estado: estadoProp, editavel, ativo, aoMudar, aoGirar, aoSalvarModelo }: Props) {
  const { height } = useWindowDimensions();
  const estado = completarCorpo(estadoProp);
  const { modelo } = estado;
  const base = useMemo(() => baseDoPerfil(perfil), [perfil]);
  const [secao, setSecao] = useState<Secao>("modelo");
  const [tocando, setTocando] = useState(false);
  const [salvo, setSalvo] = useState(false);

  const muda = (patch: Partial<EstadoCorpo>) => editavel && aoMudar?.(patch);
  const mudaModelo = (patch: Partial<ModeloCorpo>) => { setSalvo(false); muda({ modelo: { ...modelo, ...patch } }); };

  const hoje = useMemo(() => projetar(base, {}), [base]);
  const proj = projetar(base, estado);
  // sem cabelo escolhido: curto para homem, longo para mulher
  const cabelo = modelo.cabelo ?? (base.masculino >= 0.5 ? "curto" : "longo");
  const formaDepois = formaDoCorpo(base, modelo, proj);
  const comparar = estado.comparar && estado.dias > 0;
  const formas = comparar ? [formaDoCorpo(base, modelo, hoje), formaDepois] : [formaDepois];

  // "Passar os dias": o corpo vai mudando sozinho até um ano
  const ref = useRef({ dias: estado.dias, muda });
  ref.current = { dias: estado.dias, muda };
  useEffect(() => {
    if (!tocando || !ativo) return;
    const t = setInterval(() => {
      const d = Math.min(MAX_DIAS, ref.current.dias + 7);
      ref.current.muda({ dias: d });
      if (d >= MAX_DIAS) setTocando(false);
    }, 280);
    return () => clearInterval(t);
  }, [tocando, ativo]);

  const sel = estado.regiao ?? null;
  const ajuste = sel ? modelo.regioes[sel] ?? {} : {};
  const ajustar = (campo: "g" | "m", d: number) => {
    if (!sel) return;
    const v = Math.max(-5, Math.min(5, (ajuste[campo] ?? 0) + d));
    mudaModelo({ regioes: { ...modelo.regioes, [sel]: { ...ajuste, [campo]: v } } });
  };
  const marcada = (r: Regiao) => estado.marcas.includes(r);

  const semana = estado.treinos ?? base.treinos;
  const kcal = estado.kcal ?? base.metaKcal;
  const agua = estado.aguaMl ?? base.metaAguaMl;
  const proteina = estado.proteina ?? 1.6;
  const totalTreinos = TREINOS.reduce((s, t) => s + (semana[t.id] ?? 0), 0);
  const quando = estado.dias === 0 ? "Hoje" : `Daqui a ${estado.dias} dias`;
  const alturaCorpo = Math.max(220, Math.round(height * (editavel ? 0.33 : 0.46)));

  return (
    <View style={{ flex: 1, gap: 8 }}>
      <View style={[s.palco, { height: alturaCorpo }]}>
        {ativo && (
          <Corpo3D
            cena={{ formas, sel, marcas: estado.marcas, mapa: estado.mapa, pele: PELES[modelo.pele] ? modelo.pele : 1, cabelo, auto: estado.auto, giro: estado.giro, editavel }}
            aoGirar={aoGirar}
            aoSoltar={(g) => muda({ auto: false, giro: g })}
            aoTocar={(r) => { muda({ regiao: r }); if (r) setSecao("regiao"); }}
          />
        )}
        {comparar ? (
          <>
            <View pointerEvents="none" style={s.resumoComp}>
              <Text style={s.leSub}>{sinal(proj.deltaKg)} kg · gordura {sinal(proj.deltaGordaKg)} kg · massa magra {sinal(proj.deltaMagraKg)} kg</Text>
            </View>
            <View pointerEvents="none" style={s.rotulos}>
              <Text style={s.rotuloComp}>HOJE · {dec(hoje.peso)} kg</Text><Text style={s.rotuloComp}>{estado.dias} DIAS · {dec(proj.peso)} kg</Text>
            </View>
          </>
        ) : (
          <>
            <View pointerEvents="none" style={[s.lado, { left: 10 }]}>
              <Leitura rotulo="PESO" valor={`${dec(proj.peso)} kg`} sub={estado.dias > 0 ? `${sinal(proj.deltaKg)} kg` : undefined} />
              <Leitura rotulo="IMC" valor={dec(proj.imc)} />
            </View>
            <View pointerEvents="none" style={[s.lado, { right: 10, alignItems: "flex-end" }]}>
              <Leitura rotulo="GORDURA" valor={`${dec(proj.gorduraPct)}%`} sub={estado.dias > 0 ? `${sinal(proj.deltaGordaKg)} kg` : undefined} dir />
              <Leitura rotulo="MASSA MAGRA" valor={`${dec(proj.magraKg)} kg`} sub={estado.dias > 0 ? `${sinal(proj.deltaMagraKg)} kg` : undefined} dir />
            </View>
          </>
        )}
        {editavel && (
          <View style={s.botoesPalco}>
            <Redondo icone={estado.auto ? "pause" : "rotate-cw"} rotulo="Girar" onPress={() => muda({ auto: !estado.auto })} />
            <Redondo icone="columns" rotulo="Comparar" on={estado.comparar} onPress={() => muda({ comparar: !estado.comparar, dias: !estado.comparar && estado.dias === 0 ? 90 : estado.dias })} />
            <Redondo icone="thermometer" rotulo="Mapa de gordura" on={estado.mapa} onPress={() => muda({ mapa: !estado.mapa })} />
          </View>
        )}
      </View>

      {/* linha do tempo */}
      <View style={{ gap: 4 }}>
        <View style={s.linhaTempo}>
          {editavel && (
            <TouchableOpacity style={s.play} onPress={() => { if (!tocando && estado.dias >= MAX_DIAS) muda({ dias: 0 }); setTocando(!tocando); }} accessibilityRole="button" accessibilityLabel={tocando ? "Pausar" : "Passar os dias"}>
              <Feather name={tocando ? "pause" : "play"} size={16} color="#04130C" />
            </TouchableOpacity>
          )}
          <Deslizante valor={estado.dias} max={MAX_DIAS} editavel={editavel} aoMudar={(d) => { setTocando(false); muda({ dias: d }); }} />
          <Text style={s.quando}>{quando}</Text>
        </View>
        {editavel && (
          <View style={{ flexDirection: "row", gap: 6 }}>
            {ATALHOS.map((a) => <Chip key={a.d} texto={a.t} on={estado.dias === a.d} onPress={() => { setTocando(false); muda({ dias: a.d }); }} flex />)}
          </View>
        )}
      </View>

      {editavel && (
        <View style={s.secoes}>
          {([["modelo", "Corpo da pessoa", "user"], ["regiao", "Por região", "target"], ["rotina", "Rotina", "activity"]] as const).map(([id, nome, icone]) => (
            <TouchableOpacity key={id} style={[s.secaoBt, secao === id && s.secaoOn]} onPress={() => setSecao(id)} accessibilityRole="tab">
              <Feather name={icone} size={13} color={secao === id ? "#04130C" : HUD.suave} />
              <Text style={[s.secaoTxt, secao === id && { color: "#04130C" }]}>{nome}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingBottom: 16 }}>
        {!perfil && <Text style={s.nota}>O perfil do paciente ainda não chegou: o corpo usa medidas médias até ele entrar na chamada.</Text>}

        {editavel && secao === "modelo" && (
          <>
            <Text style={s.titulo}>Biotipo</Text>
            <View style={{ flexDirection: "row", gap: 6 }}>
              {BIOTIPOS.map((b) => (
                <TouchableOpacity key={b.id} style={[s.cartao, modelo.biotipo === b.id && s.cartaoOn]} onPress={() => mudaModelo({ biotipo: b.id })} accessibilityRole="button">
                  <Text style={[s.titulo, modelo.biotipo === b.id && { color: HUD.ciano }]}>{b.nome}</Text>
                  <Text style={s.mini}>{b.dica}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={s.titulo}>Formato do corpo</Text>
            <View style={s.chips}>{FORMATOS.map((f) => <Chip key={f.id} texto={f.nome} on={modelo.formato === f.id} onPress={() => mudaModelo({ formato: f.id })} />)}</View>
            <Vidro style={{ gap: 8 }}>
              {([["ombros", "Largura dos ombros"], ["cintura", "Cintura"], ["quadril", "Largura do quadril"], ["pernas", "Comprimento das pernas"]] as const).map(([k, nome]) => (
                <Passo key={k} rotulo={nome} valor={nivel(modelo[k])} menos={() => mudaModelo({ [k]: Math.max(-5, modelo[k] - 1) })} mais={() => mudaModelo({ [k]: Math.min(5, modelo[k] + 1) })} />
              ))}
            </Vidro>
            <Text style={s.titulo}>Pele e cabelo</Text>
            <View style={s.chips}>
              {PELES.map((p, i) => <TouchableOpacity key={p} style={[s.pele, { backgroundColor: p }, modelo.pele === i && s.peleOn]} onPress={() => mudaModelo({ pele: i })} accessibilityLabel={`Tom de pele ${i + 1}`} />)}
            </View>
            <View style={s.chips}>{CABELOS.map((c) => <Chip key={c.id} texto={c.nome} on={cabelo === c.id} onPress={() => mudaModelo({ cabelo: c.id })} />)}</View>
            <View style={s.chips}>
              {aoSalvarModelo && (
                <TouchableOpacity style={s.salvar} onPress={() => { aoSalvarModelo(modelo); setSalvo(true); }} accessibilityRole="button">
                  <Feather name={salvo ? "check" : "save"} size={15} color="#04130C" />
                  <Text style={s.salvarTxt}>{salvo ? "Corpo salvo" : "Salvar este corpo"}</Text>
                </TouchableOpacity>
              )}
              <Chip texto="Recomeçar do zero" onPress={() => mudaModelo({ ...MODELO_INICIAL, cabelo: undefined })} />
            </View>
          </>
        )}

        {editavel && secao === "regiao" && (
          sel ? (
            <Vidro brilho={HUD.ciano} style={{ gap: 10 }}>
              <Text style={[s.titulo, { fontSize: 15 }]}>{nomeDaRegiao(sel)}</Text>
              <Passo rotulo="Gordura" valor={nivel(ajuste.g ?? 0)} menos={() => ajustar("g", -1)} mais={() => ajustar("g", 1)} />
              <Passo rotulo="Músculo" valor={nivel(ajuste.m ?? 0)} menos={() => ajustar("m", -1)} mais={() => ajustar("m", 1)} />
              <View style={s.chips}>
                <Chip texto={marcada(sel) ? "✓ Marcada para melhorar" : "Marcar para melhorar"} on={marcada(sel)} onPress={() => muda({ marcas: marcada(sel) ? estado.marcas.filter((x) => x !== sel) : [...estado.marcas, sel] })} />
                <Chip texto="Zerar região" onPress={() => { const r = { ...modelo.regioes }; delete r[sel]; mudaModelo({ regioes: r }); }} />
              </View>
            </Vidro>
          ) : <Vidro><Text style={s.texto}>Toque numa parte do corpo para aumentar ou diminuir a gordura e o músculo dela.</Text></Vidro>
        )}

        {editavel && secao === "rotina" && (
          <>
            <Vidro style={{ gap: 8 }}>
              <Passo rotulo="Calorias por dia" valor={`${kcal.toLocaleString("pt-BR")} kcal`} menos={() => muda({ kcal: Math.max(1200, kcal - 100) })} mais={() => muda({ kcal: Math.min(6000, kcal + 100) })} />
              <Passo rotulo="Água por dia" valor={fmtL(agua)} menos={() => muda({ aguaMl: Math.max(500, agua - 250) })} mais={() => muda({ aguaMl: Math.min(6000, agua + 250) })} />
              <Passo rotulo="Proteína (g por kg)" valor={dec(proteina)} menos={() => muda({ proteina: Math.max(0.6, +(proteina - 0.2).toFixed(1)) })} mais={() => muda({ proteina: Math.min(2.4, +(proteina + 0.2).toFixed(1)) })} />
              <Passo rotulo="Segue o plano" valor={`${Math.round(estado.adesao * 100)}% dos dias`} menos={() => muda({ adesao: Math.max(0.2, +(estado.adesao - 0.1).toFixed(2)) })} mais={() => muda({ adesao: Math.min(1, +(estado.adesao + 0.1).toFixed(2)) })} />
            </Vidro>
            <Text style={s.titulo}>Exercícios por semana · {totalTreinos}x</Text>
            <Vidro style={{ gap: 8 }}>
              {TREINOS.map((t) => (
                <Passo key={t.id} icone={t.icone} rotulo={t.nome} valor={`${semana[t.id] ?? 0}x`}
                  menos={() => muda({ treinos: { ...semana, [t.id]: Math.max(0, (semana[t.id] ?? 0) - 1) } })}
                  mais={() => muda({ treinos: { ...semana, [t.id]: Math.min(7, (semana[t.id] ?? 0) + 1) } })} />
              ))}
            </Vidro>
            {(semana.musculacao ?? 0) > 0 && (
              <>
                <Text style={s.titulo}>Foco da musculação</Text>
                <View style={s.chips}>{FOCOS.map((f) => <Chip key={f.id} texto={f.nome} on={estado.foco === f.id} onPress={() => muda({ foco: f.id })} />)}</View>
              </>
            )}
            <Text style={s.nota}>"Hoje" considera {base.treinoDias} dias de treino do perfil, metade musculação e metade corrida/bike.</Text>
            <View style={s.chips}>
              <Chip texto="Voltar à rotina de hoje" onPress={() => muda({ kcal: undefined, aguaMl: undefined, proteina: undefined, treinos: undefined, foco: "todo", adesao: 0.85 })} />
            </View>
          </>
        )}

        <Vidro style={{ gap: 5 }}>
          <Text style={s.titulo}>{quando}</Text>
          <Text style={s.texto}>
            {estado.dias === 0
              ? `${dec(proj.peso)} kg e cerca de ${Math.round(proj.gorduraPct)}% de gordura.`
              : `${sinal(proj.deltaKg)} kg: gordura ${sinal(proj.deltaGordaKg)} kg e massa magra ${sinal(proj.deltaMagraKg)} kg, com ${kcal.toLocaleString("pt-BR")} kcal, ${fmtL(agua)} de água e ${totalTreinos} treinos por semana.`}
          </Text>
          {proj.noPiso && <Text style={[s.nota, { color: HUD.rosa }]}>A simulação para no limite de peso saudável (IMC 18,5).</Text>}
          {estado.dias > 0 && proj.balancoKcal < -900 && <Text style={[s.nota, { color: HUD.rosa }]}>Déficit muito agressivo: costuma perder massa magra e é difícil de manter.</Text>}
          {proj.hidratacao < 0.7 && <Text style={[s.nota, { color: HUD.ambar }]}>Pouca água: atrapalha o treino e a disposição.</Text>}
          {estado.marcas.length > 0 && <Text style={s.nota}>Para melhorar: <Text style={{ color: HUD.ambar, fontWeight: "800" }}>{estado.marcas.map(nomeDaRegiao).join(", ")}</Text></Text>}
          <Text style={s.rodape}>Ilustração estimada, não é exame nem promessa de resultado. Não dá para escolher de onde a gordura sai.</Text>
        </Vidro>
        {!editavel && <Text style={s.nota}>Sua nutricionista está mostrando como o seu corpo pode mudar. Acompanhe ao vivo.</Text>}
      </ScrollView>
    </View>
  );
}

/** Controle deslizante simples (sem biblioteca). */
function Deslizante({ valor, max, editavel, aoMudar }: { valor: number; max: number; editavel: boolean; aoMudar: (v: number) => void }) {
  const largura = useRef(1);
  const inicio = useRef(0);
  const ref = useRef({ editavel, aoMudar });
  ref.current = { editavel, aoMudar };
  const pan = useMemo(() => {
    const em = (x: number) => ref.current.aoMudar(Math.round(Math.max(0, Math.min(1, x / largura.current)) * max));
    return PanResponder.create({
      onStartShouldSetPanResponder: () => ref.current.editavel,
      onMoveShouldSetPanResponder: () => ref.current.editavel,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => { inicio.current = e.nativeEvent.locationX; em(inicio.current); },
      onPanResponderMove: (_e, g) => em(inicio.current + g.dx),
    });
  }, [max]);
  const p = `${(valor / max) * 100}%` as const;
  return (
    <View style={s.trilhoArea} onLayout={(e) => { largura.current = e.nativeEvent.layout.width; }} {...pan.panHandlers}>
      <View pointerEvents="none" style={s.trilho}><View style={[s.cheio, { width: p }]} /></View>
      <View pointerEvents="none" style={[s.pino, { left: p }]} />
    </View>
  );
}

function Leitura({ rotulo, valor, sub, dir }: { rotulo: string; valor: string; sub?: string; dir?: boolean }) {
  return (
    <View style={{ alignItems: dir ? "flex-end" : "flex-start" }}>
      <Text style={s.leRot}>{rotulo}</Text>
      <Text style={s.leVal}>{valor}</Text>
      {!!sub && <Text style={s.leSub}>{sub}</Text>}
    </View>
  );
}

function Redondo({ icone, rotulo, onPress, on }: { icone: any; rotulo: string; onPress: () => void; on?: boolean }) {
  return (
    <TouchableOpacity style={[s.redondo, on && s.redondoOn]} onPress={onPress} accessibilityRole="button" accessibilityLabel={rotulo}>
      <Feather name={icone} size={16} color={on ? "#04130C" : HUD.texto} />
    </TouchableOpacity>
  );
}

function Chip({ texto, on, onPress, flex }: { texto: string; on?: boolean; onPress: () => void; flex?: boolean }) {
  return (
    <TouchableOpacity style={[s.chip, on && s.chipOn, flex && { flex: 1, alignItems: "center", paddingHorizontal: 2 }]} onPress={onPress} accessibilityRole="button">
      <Text style={[s.chipTxt, on && { color: "#04130C" }]} numberOfLines={1}>{texto}</Text>
    </TouchableOpacity>
  );
}

function Passo({ icone, rotulo, valor, menos, mais }: { icone?: any; rotulo: string; valor: string; menos: () => void; mais: () => void }) {
  return (
    <View style={s.passo}>
      {!!icone && <Feather name={icone} size={14} color={HUD.ambar} />}
      <Text style={[s.texto, { flex: 1 }]}>{rotulo}</Text>
      <TouchableOpacity style={s.passoBt} onPress={menos} accessibilityLabel={`Diminuir ${rotulo}`}><Feather name="minus" size={16} color={HUD.texto} /></TouchableOpacity>
      <Text style={s.passoVal}>{valor}</Text>
      <TouchableOpacity style={s.passoBt} onPress={mais} accessibilityLabel={`Aumentar ${rotulo}`}><Feather name="plus" size={16} color={HUD.texto} /></TouchableOpacity>
    </View>
  );
}

const s = StyleSheet.create({
  palco: { borderRadius: 18, overflow: "hidden", borderWidth: 1, borderColor: "rgba(34,211,238,0.3)", backgroundColor: "#06201c" },
  lado: { position: "absolute", top: 8, gap: 8 },
  leRot: { color: HUD.suave, fontSize: 9, fontWeight: "800", letterSpacing: 1 },
  leVal: { color: HUD.texto, fontSize: 16, fontWeight: "800" },
  leSub: { color: HUD.ciano, fontSize: 11, fontWeight: "800" },
  resumoComp: { position: "absolute", top: 8, alignSelf: "center", backgroundColor: "rgba(0,0,0,0.45)", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  rotulos: { position: "absolute", left: 0, right: 0, bottom: 6, flexDirection: "row", justifyContent: "space-around" },
  rotuloComp: { color: HUD.texto, fontSize: 11, fontWeight: "800", letterSpacing: 1, backgroundColor: "rgba(0,0,0,0.45)", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  botoesPalco: { position: "absolute", right: 8, bottom: 30, gap: 6 },
  redondo: { width: 34, height: 34, borderRadius: 17, backgroundColor: "rgba(0,0,0,0.45)", borderWidth: 1, borderColor: HUD.borda, alignItems: "center", justifyContent: "center" },
  redondoOn: { backgroundColor: HUD.ciano, borderColor: HUD.ciano },
  linhaTempo: { flexDirection: "row", alignItems: "center", gap: 10 },
  play: { width: 34, height: 34, borderRadius: 17, backgroundColor: HUD.verde, alignItems: "center", justifyContent: "center" },
  trilhoArea: { flex: 1, height: 34, justifyContent: "center" },
  trilho: { height: 6, borderRadius: 3, backgroundColor: HUD.trilha, overflow: "hidden" },
  cheio: { height: 6, backgroundColor: HUD.verde },
  pino: { position: "absolute", width: 20, height: 20, marginLeft: -10, borderRadius: 10, backgroundColor: "#fff", borderWidth: 3, borderColor: HUD.verde },
  quando: { color: HUD.texto, fontSize: 12, fontWeight: "800", minWidth: 100, textAlign: "right" },
  secoes: { flexDirection: "row", gap: 6 },
  secaoBt: { flex: 1, flexDirection: "row", gap: 5, alignItems: "center", justifyContent: "center", paddingVertical: 9, borderRadius: 12, backgroundColor: "rgba(255,255,255,0.07)" },
  secaoOn: { backgroundColor: HUD.ciano },
  secaoTxt: { color: HUD.suave, fontSize: 11, fontWeight: "800" },
  titulo: { color: HUD.texto, fontSize: 13, fontWeight: "800" },
  texto: { color: HUD.texto, fontSize: 13, lineHeight: 19 },
  nota: { color: HUD.suave, fontSize: 12, lineHeight: 17 },
  mini: { color: HUD.suave, fontSize: 10, textAlign: "center" },
  rodape: { color: HUD.suave, fontSize: 10, lineHeight: 14, opacity: 0.85 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6, alignItems: "center" },
  chip: { paddingHorizontal: 11, paddingVertical: 8, borderRadius: 11, backgroundColor: "rgba(255,255,255,0.08)", borderWidth: 1, borderColor: HUD.borda },
  chipOn: { backgroundColor: HUD.ciano, borderColor: HUD.ciano },
  chipTxt: { color: HUD.texto, fontSize: 12, fontWeight: "800" },
  cartao: { flex: 1, alignItems: "center", gap: 2, paddingVertical: 10, borderRadius: 12, backgroundColor: "rgba(255,255,255,0.06)", borderWidth: 1, borderColor: HUD.borda },
  cartaoOn: { borderColor: HUD.ciano, backgroundColor: "rgba(34,211,238,0.12)" },
  pele: { width: 34, height: 34, borderRadius: 17, borderWidth: 2, borderColor: "transparent" },
  peleOn: { borderColor: HUD.ciano },
  salvar: { flexDirection: "row", alignItems: "center", gap: 7, backgroundColor: HUD.verde, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12 },
  salvarTxt: { color: "#04130C", fontSize: 12, fontWeight: "800" },
  passo: { flexDirection: "row", alignItems: "center", gap: 8 },
  passoBt: { width: 34, height: 34, borderRadius: 17, backgroundColor: "rgba(255,255,255,0.1)", borderWidth: 1, borderColor: HUD.borda, alignItems: "center", justifyContent: "center" },
  passoVal: { color: HUD.texto, fontSize: 13, fontWeight: "800", minWidth: 68, textAlign: "center" },
});
