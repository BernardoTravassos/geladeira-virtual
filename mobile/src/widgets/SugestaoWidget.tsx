import { createWidget } from "expo-widgets";
import { Button, Column, Image, Row, Spacer, Text } from "@expo/ui/jetpack-compose";
import { background, cornerRadius, fillMaxSize, height, paddingAll, size, width } from "@expo/ui/jetpack-compose/modifiers";
import type { PropsWidget } from "./AguaWidget";

const SugestaoWidget = (props: PropsWidget) => {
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
  // Os mesmos títulos de src/mocks/receitas.ts: uma receita por dia.
  const receitas = [
    { id: "1", titulo: "Frango grelhado com legumes" },
    { id: "2", titulo: "Omelete de espinafre" },
    { id: "3", titulo: "Tapioca com ovo e queijo" },
    { id: "4", titulo: "Salada de atum com grão-de-bico" },
    { id: "5", titulo: "Peixe assado com batata-doce" },
    { id: "6", titulo: "Iogurte com aveia e frutas" },
  ];
  const receita = receitas[Math.floor(agora.getTime() / 86400000) % receitas.length];
  return (
    <Button
      {...({ target: `geladeira://receita/${receita.id}` } as object)}
      colors={{ containerColor: "#FFF6E3" }}
      modifiers={[fillMaxSize(), cornerRadius(24)]}
    >
      <Row verticalAlignment="center" modifiers={[fillMaxSize(), paddingAll(10)]}>
        <Column modifiers={[width(112)]}>
          <Text color="#8A5A00" maxLines={1} style={{ fontSize: 11 }}>✨ Sugestão do dia</Text>
          <Text color="#2B2B2B" maxLines={3} style={{ fontSize: 14, fontWeight: "bold" }}>{receita.titulo}</Text>
          <Spacer modifiers={[height(4)]} />
          <Text color="#FFFFFF" maxLines={1} style={{ fontSize: 12, fontWeight: "bold", background: "#2F8F57" }}>{" Ver receita → "}</Text>
        </Column>
        <Spacer modifiers={[width(4)]} />
        <Image source={{ uri: `mascote_${"feliz"}` }} contentDescription={null} modifiers={[size(96, 60)]} />
      </Row>
    </Button>
  );
};

export default createWidget<PropsWidget>("SugestaoWidget", SugestaoWidget, { meta: 2500 });
