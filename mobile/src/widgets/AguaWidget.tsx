import { createWidget } from "expo-widgets";
import { Box, Button, Column, Image, Row, Spacer, Text } from "@expo/ui/jetpack-compose";
import { cornerRadius, fillMaxSize, height, size } from "@expo/ui/jetpack-compose/modifiers";

export type RefeicaoWidget = { c: string; f: number; ok: boolean };

/**
 * Estado do widget. Fica guardado no próprio widget (o painel funciona com o app fechado):
 *   goles    cada gole do dia `dia`, em ml (o último é o que "desfazer" tira)
 *   dia      "AAAA-MM-DD" a que os números se referem
 *   ops      o que foi feito pelo painel desde a última vez que o app abriu: ml positivo soma, negativo desfaz
 *   conta    a conta do app dona desses números
 *   meta     meta de água do dia, em ml
 *   seq      dias seguidos com refeição registrada, contados até `seqDia`
 *   kcal, metaKcal, refs   calorias e refeições de hoje, como o app mandou
 *   treinos  quantos treinos foram registrados em `dia`
 */
export type PropsWidget = {
  meta: number;
  goles?: number[];
  dia?: string;
  ops?: { d: string; ml: number }[];
  conta?: string;
  seq?: number;
  seqDia?: string;
  kcal?: number;
  metaKcal?: number;
  refs?: RefeicaoWidget[];
  treinos?: number;
};

const AguaWidget = (props: PropsWidget) => {
  "widget";
  // Tudo precisa estar dentro desta função: o widget roda isolado do resto do app.
  const agora = new Date();
  const data = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const hoje = data(agora);
  const ontem = data(new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() - 1));
  const mesmoDia = !props.dia || props.dia === hoje;
  const total = (mesmoDia ? props.goles || [] : []).reduce((a, b) => a + b, 0);
  const refs = (props.refs || []).map((r) => (mesmoDia ? r : { c: r.c, f: r.f, ok: false }));
  const sequencia = props.seqDia === hoje || props.seqDia === ontem ? props.seq || 0 : 0;

  // Humor do mascote. As mesmas regras estão em PainelActivity.kt: mude nos dois.
  // Só as refeições principais deixam triste (lanche e ceia nem todo mundo faz), 1h30 depois do horário.
  const minutos = agora.getHours() * 60 + agora.getMinutes();
  const principais = [
    { c: "cafe", limite: 9 * 60, nome: "o café" },
    { c: "almoco", limite: 14 * 60, nome: "o almoço" },
    { c: "jantar", limite: 21 * 60, nome: "o jantar" },
  ];
  const falta = (c: string) => refs.some((r) => r.c === c && !r.ok);
  const esquecidas = principais.filter((p) => minutos >= p.limite && falta(p.c));
  const esquecida = esquecidas[esquecidas.length - 1];
  // Água esperada: cresce das 8h às 20h; atrasado é menos de 60% disso.
  const esperado = props.meta * Math.min(Math.max((minutos - 8 * 60) / (12 * 60), 0), 1);
  const diaCompleto = refs.length > 0 && !principais.some((p) => falta(p.c)) && total >= props.meta;
  const humor = !refs.length ? "feliz" : esquecida ? "triste" : total < esperado * 0.6 ? "sede" : diaCompleto ? "festa" : "feliz";
  const frase = !refs.length
    ? "Abra o app!"
    : humor === "triste" ? `Esqueceu ${esquecida.nome}?`
    : humor === "sede" ? "Tô com sede!"
    : humor === "festa" ? "Dia perfeito! 🎉"
    : "Tudo em dia!";
  // O céu acompanha o relógio, como num widget de clima: manhã, pôr do sol à tarde e noite estrelada.
  // As imagens saem de scripts/gerar-imagens.js; o Android redesenha o widget a cada 30 minutos.
  const periodo = minutos >= 5 * 60 && minutos < 12 * 60 ? "manha" : minutos >= 12 * 60 && minutos < 18 * 60 + 30 ? "tarde" : "noite";
  const corDeFundo = periodo === "manha" ? "#8FD2FF" : periodo === "tarde" ? "#B04F70" : "#16245A";
  const corDoTexto = periodo === "manha" ? "#10314A" : "#FFFFFF";

  return (
    // O widget inteiro é um botão que abre o painel com os atalhos.
    <Button
      {...({ target: "geladeirapainel://abrir" } as object)}
      colors={{ containerColor: corDeFundo }}
      modifiers={[fillMaxSize(), cornerRadius(28)]}
    >
      <Box contentAlignment="bottomCenter" modifiers={[fillMaxSize()]}>
        <Image source={{ uri: `ceu_${periodo}` }} contentDescription={null} contentScale="crop" modifiers={[fillMaxSize(), cornerRadius(28)]} />
        <Image source={{ uri: `mascote_${humor}` }} contentDescription={null} modifiers={[size(104, 64)]} />
        <Column horizontalAlignment="center" modifiers={[fillMaxSize()]}>
          <Spacer modifiers={[height(6)]} />
          <Row verticalAlignment="center">
            <Text color={corDoTexto} style={{ fontSize: 20, fontWeight: "bold" }}>{`🔥 ${sequencia}${humor === "triste" ? " ❗" : ""}`}</Text>
          </Row>
          <Text color="#FFFFFF" maxLines={1} style={{ fontSize: 13 }}>{frase}</Text>
        </Column>
      </Box>
    </Button>
  );
};

export default createWidget<PropsWidget>("AguaWidget", AguaWidget, { meta: 2500 });
