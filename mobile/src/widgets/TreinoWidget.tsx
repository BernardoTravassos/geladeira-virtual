import { createWidget } from "expo-widgets";
import { Button, Column, Image, Row, Spacer, Text } from "@expo/ui/jetpack-compose";
import { cornerRadius, fillMaxSize, paddingAll, size, width } from "@expo/ui/jetpack-compose/modifiers";
import type { PropsWidget } from "./AguaWidget";

const TreinoWidget = (props: PropsWidget) => {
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
  return (
    <Button
      {...({ target: "geladeira://abrir" } as object)}
      colors={{ containerColor: "#26305F" }}
      modifiers={[fillMaxSize(), cornerRadius(24)]}
    >
      <Row verticalAlignment="center" modifiers={[fillMaxSize(), paddingAll(10)]}>
        <Column modifiers={[width(112)]}>
          <Text color="#FFFFFF" maxLines={2} style={{ fontSize: 20, fontWeight: "bold" }}>{treinos > 0 ? `${treinos} ${treinos === 1 ? "treino" : "treinos"}` : "Nenhum treino"}</Text>
          <Text color="#C9D2FF" maxLines={2} style={{ fontSize: 13 }}>{treinos > 0 ? "concluído!" : "ainda hoje"}</Text>
        </Column>
        <Spacer modifiers={[width(4)]} />
        <Image source={{ uri: `mascote_${treinos > 0 ? "festa" : "feliz"}` }} contentDescription={null} modifiers={[size(96, 60)]} />
      </Row>
    </Button>
  );
};

export default createWidget<PropsWidget>("TreinoWidget", TreinoWidget, { meta: 2500 });
