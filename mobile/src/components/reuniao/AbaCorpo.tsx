import React, { useMemo } from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { baseDoPerfil, CORPO_INICIAL, nomeDaRegiao, projetar, REGIOES, type EstadoCorpo, type Regiao } from "../../utils/corpo";
import type { PerfilApi } from "../../utils/nutricao";
import { fmtL } from "../../utils/reuniaoDados";
import { HUD, Vidro } from "./hud";
import CorpoHolograma from "./CorpoHolograma";

type Props = {
  perfil: PerfilApi | null;
  estado?: EstadoCorpo;
  editavel: boolean;
  ativo: boolean;
  aoMudar?: (patch: Partial<EstadoCorpo>) => void;
  aoGirar?: (graus: number) => void;
};

const SEMANAS = [0, 4, 8, 12, 24];
const sinal = (n: number, casas = 1) => `${n > 0.05 ? "+" : n < -0.05 ? "−" : ""}${Math.abs(n).toLocaleString("pt-BR", { maximumFractionDigits: casas, minimumFractionDigits: casas })}`;

/** Aba "Corpo": o holograma que a nutricionista gira e transforma, e o paciente acompanha ao vivo. */
export default function AbaCorpo({ perfil, estado: estadoProp, editavel, ativo, aoMudar, aoGirar }: Props) {
  const { height } = useWindowDimensions();
  const estado = estadoProp ?? CORPO_INICIAL;
  const base = useMemo(() => baseDoPerfil(perfil), [perfil]);
  const proj = useMemo(() => projetar(base, estado), [base, estado.kcal, estado.aguaMl, estado.treinoDias, estado.semanas]); // eslint-disable-line react-hooks/exhaustive-deps
  const muda = (patch: Partial<EstadoCorpo>) => editavel && aoMudar?.(patch);

  const kcal = estado.kcal ?? base.metaKcal;
  const agua = estado.aguaMl ?? base.metaAguaMl;
  const dias = estado.treinoDias ?? base.treinoDias;
  const mudouCenario = estado.kcal !== undefined || estado.aguaMl !== undefined || estado.treinoDias !== undefined || estado.semanas > 0;

  const sel = estado.regiao ?? null;
  const marcada = (r: Regiao) => estado.marcas.includes(r);
  const alternarMarca = (r: Regiao) => muda({ marcas: marcada(r) ? estado.marcas.filter((x) => x !== r) : [...estado.marcas, r] });
  const atencao = REGIOES.filter((r) => proj.calor[r.id] > 0.55).map((r) => r.nome);

  const alturaHolo = Math.max(200, Math.min(300, Math.round(height * 0.34)));

  return (
    <View style={{ flex: 1, gap: 10 }}>
      <CorpoHolograma base={base} estado={estado} editavel={editavel} ativo={ativo} altura={alturaHolo} aoGirar={aoGirar} aoMudar={muda} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingBottom: 16 }}>
        {!perfil && <Text style={s.nota}>O perfil do paciente ainda não chegou: o corpo usa medidas médias (70 kg, 170 cm) até ele entrar na chamada.</Text>}

        {/* região apontada */}
        {sel && (
          <Vidro brilho={HUD.ciano} style={{ gap: 8 }}>
            <View style={s.linhaEntre}>
              <Text style={s.titulo}>{nomeDaRegiao(sel)}</Text>
              <Text style={[s.nota, { color: proj.calor[sel] > 0.55 ? HUD.rosa : proj.calor[sel] > 0.25 ? HUD.ambar : HUD.verde, fontWeight: "800" }]}>
                {proj.calor[sel] > 0.55 ? "Atenção" : proj.calor[sel] > 0.25 ? "Acompanhar" : "Em bom ponto"}
              </Text>
            </View>
            {editavel ? (
              <TouchableOpacity style={[s.botao, marcada(sel) && s.botaoOn]} onPress={() => alternarMarca(sel)} accessibilityRole="button">
                <Feather name={marcada(sel) ? "check-circle" : "target"} size={15} color={marcada(sel) ? "#04130C" : HUD.ambar} />
                <Text style={[s.botaoTxt, marcada(sel) && { color: "#04130C" }]}>{marcada(sel) ? "Marcado para melhorar" : "Marcar para melhorar"}</Text>
              </TouchableOpacity>
            ) : marcada(sel) && <Text style={s.nota}>Sua nutricionista marcou esta região para trabalhar com você.</Text>}
          </Vidro>
        )}

        {/* leitura em palavras */}
        <Vidro style={{ gap: 6 }}>
          <Text style={s.titulo}>{estado.semanas === 0 ? "Hoje" : `Daqui a ${estado.semanas} semanas`}</Text>
          {estado.semanas === 0 ? (
            <Text style={s.corpoTxt}>{`${proj.peso.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} kg · IMC ${proj.imc.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} · gordura estimada ${Math.round(proj.gorduraPct)}%. Escolha um prazo abaixo para ver o corpo mudar.`}</Text>
          ) : (
            <Text style={s.corpoTxt}>{`${sinal(proj.deltaKg)} kg no total: gordura ${sinal(proj.deltaGordaKg)} kg e massa magra ${sinal(proj.deltaMagraKg)} kg. Balanço de ${sinal(proj.balancoKcal, 0)} kcal por dia.`}</Text>
          )}
          {proj.balancoKcal < -900 && estado.semanas > 0 && <Text style={[s.nota, { color: HUD.rosa }]}>Déficit muito agressivo: costuma perder massa magra e é difícil de manter.</Text>}
          {proj.hidratacao < 0.7 && <Text style={[s.nota, { color: HUD.ambar }]}>Pouca água: o corpo retém menos água e o holograma fica mais apagado.</Text>}
          {atencao.length > 0 && <Text style={s.nota}>Pontos de atenção: <Text style={{ color: HUD.texto, fontWeight: "800" }}>{atencao.join(", ")}</Text></Text>}
          {estado.marcas.length > 0 && <Text style={s.nota}>Marcados para melhorar: <Text style={{ color: HUD.ambar, fontWeight: "800" }}>{estado.marcas.map(nomeDaRegiao).join(", ")}</Text></Text>}
          <Text style={s.rodape}>Ilustração estimada a partir do perfil e do cenário. Não substitui avaliação física.</Text>
        </Vidro>

        {editavel && (
          <>
            <Text style={s.secao}>Olhar para frente</Text>
            <View style={s.chips}>
              {SEMANAS.map((n) => (
                <TouchableOpacity key={n} style={[s.chip, estado.semanas === n && s.chipOn]} onPress={() => muda({ semanas: n })} accessibilityRole="button">
                  <Text style={[s.chipTxt, estado.semanas === n && { color: "#04130C" }]}>{n === 0 ? "Hoje" : `${n} sem`}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={s.secao}>Monte o cenário</Text>
            <Vidro style={{ gap: 14 }}>
              <Passo icone="zap" cor={HUD.verde} rotulo="Calorias por dia" valor={`${kcal.toLocaleString("pt-BR")} kcal`} editavel
                menos={() => muda({ kcal: Math.max(1000, kcal - 100) })} mais={() => muda({ kcal: Math.min(6000, kcal + 100) })} />
              <Passo icone="droplet" cor={HUD.ciano} rotulo="Água por dia" valor={fmtL(agua)} editavel
                menos={() => muda({ aguaMl: Math.max(500, agua - 250) })} mais={() => muda({ aguaMl: Math.min(6000, agua + 250) })} />
              <Passo icone="activity" cor={HUD.ambar} rotulo="Treino por semana" valor={`${dias} ${dias === 1 ? "dia" : "dias"}`} editavel
                menos={() => muda({ treinoDias: Math.max(0, dias - 1) })} mais={() => muda({ treinoDias: Math.min(7, dias + 1) })} />
              <Text style={s.nota}>Hoje: {base.metaKcal.toLocaleString("pt-BR")} kcal de meta, gasto de ≈ {Math.round(base.gastoKcal).toLocaleString("pt-BR")} kcal, {fmtL(base.metaAguaMl)} de água e {base.treinoDias} dias de treino.</Text>
            </Vidro>

            <View style={s.chips}>
              <TouchableOpacity style={s.botao} onPress={() => muda({ auto: !estado.auto })} accessibilityRole="button">
                <Feather name={estado.auto ? "pause" : "rotate-cw"} size={15} color={HUD.ciano} />
                <Text style={s.botaoTxt}>{estado.auto ? "Parar giro" : "Girar sozinho"}</Text>
              </TouchableOpacity>
              {mudouCenario && (
                <TouchableOpacity style={s.botao} onPress={() => muda({ kcal: undefined, aguaMl: undefined, treinoDias: undefined, semanas: 0 })} accessibilityRole="button">
                  <Feather name="corner-up-left" size={15} color={HUD.ciano} />
                  <Text style={s.botaoTxt}>Voltar a hoje</Text>
                </TouchableOpacity>
              )}
              {estado.marcas.length > 0 && (
                <TouchableOpacity style={s.botao} onPress={() => muda({ marcas: [] })} accessibilityRole="button">
                  <Feather name="x" size={15} color={HUD.suave} />
                  <Text style={s.botaoTxt}>Limpar marcas</Text>
                </TouchableOpacity>
              )}
            </View>
          </>
        )}
        {!editavel && <Text style={s.nota}>Sua nutricionista está mostrando como o seu corpo pode mudar. Acompanhe ao vivo.</Text>}
      </ScrollView>
    </View>
  );
}

function Passo({ icone, cor, rotulo, valor, menos, mais, editavel }: { icone: any; cor: string; rotulo: string; valor: string; menos: () => void; mais: () => void; editavel: boolean }) {
  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><Feather name={icone} size={14} color={cor} /><Text style={s.titulo}>{rotulo}</Text></View>
      <View style={s.passo}>
        {editavel ? <TouchableOpacity style={s.passoBt} onPress={menos} accessibilityLabel="Diminuir"><Feather name="minus" size={18} color={HUD.texto} /></TouchableOpacity> : <View style={{ width: 40 }} />}
        <Text style={[s.passoVal, { color: cor, textShadowColor: cor }]}>{valor}</Text>
        {editavel ? <TouchableOpacity style={s.passoBt} onPress={mais} accessibilityLabel="Aumentar"><Feather name="plus" size={18} color={HUD.texto} /></TouchableOpacity> : <View style={{ width: 40 }} />}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  titulo: { color: HUD.texto, fontSize: 13, fontWeight: "800", letterSpacing: 0.3 },
  secao: { color: HUD.suave, fontSize: 11, fontWeight: "800", letterSpacing: 1, textTransform: "uppercase", marginTop: 2 },
  nota: { color: HUD.suave, fontSize: 12, lineHeight: 17 },
  corpoTxt: { color: HUD.texto, fontSize: 13, lineHeight: 19 },
  rodape: { color: HUD.suave, fontSize: 10, lineHeight: 14, marginTop: 2, opacity: 0.8 },
  linhaEntre: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 12, backgroundColor: "rgba(255,255,255,0.08)", borderWidth: 1, borderColor: HUD.borda },
  chipOn: { backgroundColor: HUD.ciano, borderColor: HUD.ciano },
  chipTxt: { color: HUD.texto, fontSize: 13, fontWeight: "800" },
  botao: { flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 12, backgroundColor: "rgba(255,255,255,0.08)", borderWidth: 1, borderColor: HUD.borda, alignSelf: "flex-start" },
  botaoOn: { backgroundColor: HUD.ambar, borderColor: HUD.ambar },
  botaoTxt: { color: HUD.texto, fontSize: 12, fontWeight: "800" },
  passo: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  passoBt: { width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.1)", borderWidth: 1, borderColor: HUD.borda, alignItems: "center", justifyContent: "center" },
  passoVal: { fontSize: 22, fontWeight: "800", textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 10 },
});
