import { createWidget } from "expo-widgets";
import { Button, Column, Image, Row, Spacer, Text } from "@expo/ui/jetpack-compose";
import { cornerRadius, fillMaxSize, paddingAll, size, width } from "@expo/ui/jetpack-compose/modifiers";
import type { PropsWidget } from "./AguaWidget";

const SequenciaWidget = (props: PropsWidget) => {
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
  const ontem = data(new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() - 1));
  const sequencia = props.seqDia === data(agora) || props.seqDia === ontem ? props.seq || 0 : 0;
  return (
    <Button
      {...({ target: "geladeira://abrir" } as object)}
      colors={{ containerColor: "#FFE9A8" }}
      modifiers={[fillMaxSize(), cornerRadius(24)]}
    >
      <Row verticalAlignment="center" modifiers={[fillMaxSize(), paddingAll(10)]}>
        <Column modifiers={[width(112)]}>
          <Text color="#7A5200" maxLines={1} style={{ fontSize: 12 }}>Sua sequência</Text>
          <Text color="#3B2A00" maxLines={1} style={{ fontSize: 26, fontWeight: "bold" }}>{`${sequencia} ${sequencia === 1 ? "dia" : "dias"}`}</Text>
          <Text color="#7A5200" maxLines={1} style={{ fontSize: 12 }}>Você consegue!</Text>
        </Column>
        <Spacer modifiers={[width(4)]} />
        <Image source={{ uri: `mascote_${"festa"}` }} contentDescription={null} modifiers={[size(96, 60)]} />
      </Row>
    </Button>
  );
};

export default createWidget<PropsWidget>("SequenciaWidget", SequenciaWidget, { meta: 2500 });
