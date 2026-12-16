import React, { useCallback, useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { WebView } from "react-native-webview";
import { canalGiro, type Forma, type Regiao } from "../../utils/corpo";
import { CORPO_3D_HTML } from "./corpo3dHtml";
import { HUD } from "./hud";

export type CenaCorpo = {
  /** Uma forma, ou duas lado a lado (hoje e depois). */
  formas: Forma[];
  sel: Regiao | null;
  marcas: Regiao[];
  mapa: boolean;
  /** Índice em PELES. */
  pele: number;
  cabelo: string;
  auto: boolean;
  giro: number;
  editavel: boolean;
};

type Props = { cena: CenaCorpo; aoTocar: (r: Regiao | null) => void; aoGirar?: (graus: number) => void; aoSoltar: (graus: number) => void };

const FONTE = { html: CORPO_3D_HTML };

/** A WebView com o corpo em 3D. Só recebe a cena; quem decide tudo é a aba. */
export default function Corpo3D({ cena, aoTocar, aoGirar, aoSoltar }: Props) {
  const web = useRef<WebView<{}>>(null);
  const [pronto, setPronto] = useState(false);
  const [falhou, setFalhou] = useState(false);
  const json = JSON.stringify(cena);

  const injetar = useCallback((js: string) => web.current?.injectJavaScript(`${js};true;`), []);
  useEffect(() => { if (pronto) injetar(`window.corpo(${json})`); }, [json, pronto, injetar]);
  useEffect(() => canalGiro.ouvir((g) => injetar(`window.giro(${Number(g) || 0})`)), [injetar]);

  if (falhou) return <View style={s.falha}><Text style={s.falhaTxt}>Este aparelho não conseguiu desenhar o corpo em 3D.</Text></View>;
  return (
    <WebView
      ref={web}
      source={FONTE}
      originWhitelist={["*"]}
      style={s.web}
      containerStyle={s.web}
      scrollEnabled={false}
      overScrollMode="never"
      nestedScrollEnabled
      androidLayerType="hardware"
      onMessage={(e) => {
        let m: any;
        try { m = JSON.parse(e.nativeEvent.data); } catch { return; }
        if (m.t === "pronto") setPronto(true);
        else if (m.t === "toque") aoTocar(m.regiao);
        else if (m.t === "giro") aoGirar?.(m.g);
        else if (m.t === "solto") aoSoltar(m.g);
        else if (m.t === "erro") setFalhou(true);
      }}
    />
  );
}

const s = StyleSheet.create({
  web: { flex: 1, backgroundColor: "#06201c" },
  falha: { flex: 1, alignItems: "center", justifyContent: "center", padding: 20 },
  falhaTxt: { color: HUD.suave, fontSize: 13, textAlign: "center" },
});
