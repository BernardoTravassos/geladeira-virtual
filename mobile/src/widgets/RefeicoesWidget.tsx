import { createWidget } from "expo-widgets";
import { Button, Column, Image, LinearProgressIndicator, Row, Spacer, Text } from "@expo/ui/jetpack-compose";
import { cornerRadius, fillMaxSize, fillMaxWidth, height, paddingAll, size, width } from "@expo/ui/jetpack-compose/modifiers";
import type { PropsWidget } from "./AguaWidget";

const RefeicoesWidget = (props: PropsWidget) => {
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
  const humor = refs.length && feitas === refs.length ? "festa" : "feliz";
  return (
    <Button
      {...({ target: "geladeira://abrir" } as object)}
      colors={{ containerColor: "#EAF6E2" }}
      modifiers={[fillMaxSize(), cornerRadius(24)]}
    >
      <Row verticalAlignment="center" modifiers={[fillMaxSize(), paddingAll(8)]}>
        <Image source={{ uri: `mascote_${humor}` }} contentDescription={null} modifiers={[size(84, 52)]} />
        <Spacer modifiers={[width(6)]} />
        <Column modifiers={[fillMaxWidth()]}>
          <Text color="#1F3A2A" maxLines={1} style={{ fontSize: 22, fontWeight: "bold" }}>{`${feitas} ${feitas === 1 ? "refeição" : "refeições"}`}</Text>
          <Text color="#5F7A68" maxLines={1} style={{ fontSize: 12 }}>{refs.length ? `de ${refs.length} hoje` : "Abra o app"}</Text>
          <Spacer modifiers={[height(4)]} />
          <LinearProgressIndicator progress={refs.length ? feitas / refs.length : 0} color="#4CAF50" trackColor="#D3E8C8" modifiers={[fillMaxWidth()]} />
        </Column>
      </Row>
    </Button>
  );
};

export default createWidget<PropsWidget>("RefeicoesWidget", RefeicoesWidget, { meta: 2500 });
