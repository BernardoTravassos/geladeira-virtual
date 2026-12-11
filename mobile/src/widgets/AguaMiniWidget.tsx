import { createWidget } from "expo-widgets";
import { Button, Column, Image, LinearProgressIndicator, Row, Spacer, Text } from "@expo/ui/jetpack-compose";
import { cornerRadius, fillMaxSize, fillMaxWidth, height, paddingAll, size, width } from "@expo/ui/jetpack-compose/modifiers";
import type { PropsWidget } from "./AguaWidget";

const AguaMiniWidget = (props: PropsWidget) => {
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
  const humor = ml < props.meta * 0.5 ? "sede" : "feliz";
  return (
    <Button
      {...({ target: "geladeira://abrir" } as object)}
      colors={{ containerColor: "#E3F1FD" }}
      modifiers={[fillMaxSize(), cornerRadius(24)]}
    >
      <Row verticalAlignment="center" modifiers={[fillMaxSize(), paddingAll(8)]}>
        <Image source={{ uri: `mascote_${humor}` }} contentDescription={null} modifiers={[size(84, 52)]} />
        <Spacer modifiers={[width(6)]} />
        <Column modifiers={[fillMaxWidth()]}>
          <Row verticalAlignment="bottom">
            <Text color="#16507E" maxLines={1} style={{ fontSize: 24, fontWeight: "bold" }}>{agua(ml)}</Text>
          </Row>
          <Text color="#4F7A9C" maxLines={1} style={{ fontSize: 12 }}>{`de ${agua(props.meta)}`}</Text>
          <Spacer modifiers={[height(4)]} />
          <LinearProgressIndicator progress={Math.min(ml / props.meta, 1)} color="#2D8CFF" trackColor="#C9E2F8" modifiers={[fillMaxWidth()]} />
        </Column>
      </Row>
    </Button>
  );
};

export default createWidget<PropsWidget>("AguaMiniWidget", AguaMiniWidget, { meta: 2500 });
