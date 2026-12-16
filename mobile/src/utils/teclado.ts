import { useEffect, useRef, useState, type ComponentRef } from "react";
import { Dimensions, Keyboard, Platform, type View } from "react-native";

/**
 * Quanto o teclado cobre de uma tela. No Android atual a janela vai até as bordas e não encolhe sozinha,
 * então medimos a sobreposição de verdade (se a janela encolher, dá zero e nada é somado em dobro).
 * Não funciona dentro de um Modal: lá o Android não avisa que o teclado abriu.
 */
export function useRecuoTeclado(rodape: number) {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const [recuo, setRecuo] = useState(0);
  useEffect(() => {
    const ios = Platform.OS === "ios";
    const abriu = Keyboard.addListener(ios ? "keyboardWillShow" : "keyboardDidShow", (e) => {
      const { screenY, height } = e.endCoordinates;
      const topo = ios ? screenY : Math.min(screenY, Dimensions.get("screen").height - height - rodape);
      ref.current?.measureInWindow((_x, y, _w, h) => setRecuo(Math.max(0, y + h - topo)));
    });
    const fechou = Keyboard.addListener(ios ? "keyboardWillHide" : "keyboardDidHide", () => setRecuo(0));
    return () => { abriu.remove(); fechou.remove(); };
  }, [rodape]);
  return { ref, recuo };
}
