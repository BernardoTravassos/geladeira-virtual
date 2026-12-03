import { createWidget } from "expo-widgets";
import { Box, Button, CircularProgressIndicator, Column, Image, Row, Spacer, Text } from "@expo/ui/jetpack-compose";
import { background, cornerRadius, fillMaxSize, height, size, width } from "@expo/ui/jetpack-compose/modifiers";
import type { PropsWidget } from "./AguaWidget";

const DiaWidget = (props: PropsWidget) => {
  "widget";
  // Tudo precisa estar dentro desta função: o widget roda isolado do resto do app.
  const agora = new Date();
  const data = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const mesmoDia = !props.dia || props.dia === data(agora);
  const ml = (mesmoDia ? props.goles || [] : []).reduce((a, b) => a + b, 0);
  const refs = props.refs || [];
  const feitas = mesmoDia ? refs.filter((r) => r.ok).length : 0;
  const kcal = mesmoDia ? props.kcal || 0 : 0;
  const metaKcal = props.metaKcal || 2000;
  const treinos = mesmoDia ? props.treinos || 0 : 0;
  const milhar = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const agua = (v: number) => (v < 1000 ? `${Math.round(v)} ml` : `${(v / 1000).toFixed(1).replace(".", ",")} L`);
  // O cartão é a arte de dia_manha / dia_tarde / dia_noite (166 x 250 dp, mesma proporção da imagem).
  // O texto e as barras já vêm na arte; só o anel de calorias, a meta e os números do painel são desenhados aqui,
  // nas posições medidas na imagem. Por isso o widget tem tamanho fixo (resizeMode "none").
  const minutos = agora.getHours() * 60 + agora.getMinutes();
  const periodo = minutos >= 5 * 60 && minutos < 12 * 60 ? "manha" : minutos >= 12 * 60 && minutos < 18 * 60 + 30 ? "tarde" : "noite";
  const disco = periodo === "manha" ? "#EAF4FF" : periodo === "tarde" ? "#FBEFCF" : "#2B2C78";
  const trilho = periodo === "manha" ? "#D3E2F3" : periodo === "tarde" ? "#EBD6A4" : "#8F88D2";
  const texto = periodo === "manha" ? "#1B2A4A" : periodo === "tarde" ? "#2A1F3A" : "#FFFFFF";
  const coluna = (valor: string, rotulo: string) => (
    <Column horizontalAlignment="center" modifiers={[width(48)]}>
      <Text color="#1F2A44" maxLines={1} style={{ fontSize: 12, fontWeight: "bold" }}>{valor}</Text>
      <Text color="#4A5568" maxLines={1} style={{ fontSize: 9 }}>{rotulo}</Text>
    </Column>
  );

  return (
    <Button
      {...({ target: "geladeirapainel://abrir" } as object)}
      colors={{ containerColor: "#00000000" }}
      modifiers={[fillMaxSize()]}
    >
      <Box contentAlignment="center" modifiers={[fillMaxSize()]}>
        <Box modifiers={[size(166, 250)]}>
          <Image source={{ uri: `dia_${periodo}` }} contentDescription={null} contentScale="fit" modifiers={[size(166, 250)]} />
          <Column modifiers={[size(166, 250)]}>
            <Spacer modifiers={[height(72)]} />
            <Row>
              <Spacer modifiers={[width(88)]} />
              <Box contentAlignment="center" modifiers={[size(78, 78), background(disco), cornerRadius(39)]}>
                <CircularProgressIndicator progress={Math.min(kcal / metaKcal, 1)} color="#5BC236" trackColor={trilho} modifiers={[size(70, 70)]} />
                <Column horizontalAlignment="center">
                  <Text color={texto} maxLines={1} style={{ fontSize: 16, fontWeight: "bold" }}>{milhar(kcal)}</Text>
                  <Text color={texto} maxLines={1} style={{ fontSize: 10 }}>kcal</Text>
                </Column>
              </Box>
            </Row>
            <Spacer modifiers={[height(2)]} />
            <Row>
              <Spacer modifiers={[width(85)]} />
              <Column horizontalAlignment="center" modifiers={[width(80)]}>
                <Text color={texto} maxLines={1} style={{ fontSize: 10 }}>{`de ${milhar(metaKcal)}`}</Text>
              </Column>
            </Row>
            <Spacer modifiers={[height(56)]} />
            <Row>
              <Spacer modifiers={[width(12)]} />
              {coluna(String(feitas), feitas === 1 ? "refeição" : "refeições")}
              {coluna(String(treinos), treinos === 1 ? "treino" : "treinos")}
              {coluna(agua(ml), "água")}
            </Row>
          </Column>
        </Box>
      </Box>
    </Button>
  );
};

export default createWidget<PropsWidget>("DiaWidget", DiaWidget, { meta: 2500 });
