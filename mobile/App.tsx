import React, { useEffect, useRef, useState } from "react";
import { AppState, Linking, View } from "react-native";
import { DarkTheme, DefaultTheme, NavigationContainer, useNavigationContainerRef } from "@react-navigation/native";
import { TemaProvider, useTema } from "./src/theme/tema";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import AsyncStorage from "@react-native-async-storage/async-storage";

import LoginScreen from "./src/screens/LoginScreen";
import EsqueciSenhaScreen from "./src/screens/EsqueciSenhaScreen";
import NutriLoginScreen from "./src/screens/NutriLoginScreen";
import NutriPacientesScreen from "./src/screens/NutriPacientesScreen";
import NutriPacienteScreen from "./src/screens/NutriPacienteScreen";
import WizardScreen from "./src/screens/WizardScreen";
import HomeScreen, { refeicoesBase } from "./src/screens/HomeScreen";
import RefeicaoScreen from "./src/screens/RefeicaoScreen";
import HistoricoScreen from "./src/screens/HistoricoScreen";
import PerfilScreen from "./src/screens/PerfilScreen";
import TermosScreen from "./src/screens/TermosScreen";
import ReceitaScreen from "./src/screens/ReceitaScreen";
import SmartwatchScreen from "./src/screens/SmartwatchScreen";
import LembretesScreen from "./src/screens/LembretesScreen";
import ReuniaoScreen from "./src/screens/ReuniaoScreen";
import AgendaReunioesScreen from "./src/screens/AgendaReunioesScreen";
import ConversaScreen from "./src/screens/ConversaScreen";
import { ouvirToquesDeReuniao, registrarPush } from "./src/utils/avisosReuniao";
import TreinoScreen from "./src/screens/TreinoScreen";
import RecompensasScreen from "./src/screens/RecompensasScreen";
import ReceitasScreen from "./src/screens/ReceitasScreen";
import NutricionistasScreen from "./src/screens/NutricionistasScreen";
import NutriPerfilScreen from "./src/screens/NutriPerfilScreen";
import TransicaoLogo, { TransicaoLogoRef } from "./src/components/TransicaoLogo";
import { FeedbackProvider } from "./src/components/Feedback";
import { CHAVE_PAPEL, encerrarSessao } from "./src/services/nutri";
import { renovarSessao } from "./src/services/api";
import { sincronizar } from "./src/utils/sincronizacao";
import { sincronizarCatalogo } from "./src/utils/catalogoServidor";
import { configurarNotificacoes, reagendarLembretes } from "./src/utils/lembretes";

configurarNotificacoes();

export type RootStackParamList = {
  Login: undefined;
  EsqueciSenha: undefined;
  NutriLogin: undefined;
  NutriPacientes: undefined;
  NutriPaciente: { item: import("./src/services/nutri").PacienteDoNutri };
  Wizard: undefined;
  Home: { camera?: number } | undefined;
  Perfil: undefined;
  Termos: undefined;
  Smartwatch: undefined;
  Lembretes: undefined;
  Reuniao: { vinculoId: string; nome?: string; perfil?: any };
  Treino: undefined;
  Conversa: { vinculoId: string; nome?: string };
  Receita: { id: string };
  Receitas: undefined;
  Recompensas: undefined;
  Nutricionistas: undefined;
  AgendaReunioes: { agendarVinculo?: string } | undefined;
  NutriPerfil: { id?: string } | undefined;
  Historico: { periodo?: "dia" | "semana" | "mes" | "semestre" };
  Refeicao: { chave: string; nome: string; icone: string; fracaoDaMeta: number };
};

const ABAS = ["Home", "Treino", "Historico", "Perfil"];

const Stack = createNativeStackNavigator<RootStackParamList>();

function Principal() {
  const { cores, escuro } = useTema();
  const navegacao = useNavigationContainerRef();
  const transicao = useRef<TransicaoLogoRef>(null);
  const rotaAnterior = useRef<string | undefined>(undefined);
  const [initialRoute, setInitialRoute] = useState<keyof RootStackParamList | null>(null);

  useEffect(() => {
    // Verifica se já existe um login salvo e se o perfil (wizard) já foi preenchido.
    // Assim decidimos direto qual tela mostrar primeiro — sem piscar a tela de login à toa.
    async function checkStoredSession() {
      const token = await AsyncStorage.getItem("@geladeira:token");
      const wizardDone = await AsyncStorage.getItem("@geladeira:wizardDone");

      const nutri = (await AsyncStorage.getItem(CHAVE_PAPEL)) === "nutricionista";

      if (!token) {
        setInitialRoute("Login");
      } else if (nutri) {
        setInitialRoute("NutriPacientes"); // nutricionista não passa por wizard nem sincroniza diário
        renovarSessao();
        return;
      } else if (token && !wizardDone) {
        setInitialRoute("Wizard");
      } else {
        setInitialRoute("Home");
      }
      if (token) {
        // Renova o login em segundo plano; se a sessão já venceu, pede para entrar de novo.
        renovarSessao().then(async (valida) => {
          if (valida) return;
          await encerrarSessao();
          if (navegacao.isReady()) navegacao.reset({ index: 0, routes: [{ name: "Login" }] } as never);
        });
        sincronizar(); // segundo plano: reenvia pendências e atualiza o diário
        sincronizarCatalogo(); // alimentos (e seus nutrientes) do banco
      }
    }
    checkStoredSession();
  }, []);

  // Toque num widget: geladeira://refeicao/<chave>?f=<fração da meta> ou geladeira://receita/<id>
  async function abrirLink(url: string | null | undefined) {
    const receita = url?.match(/^geladeira:\/\/receita\/(\w+)/)?.[1];
    const achado = url?.match(/^geladeira:\/\/refeicao\/([a-z-]+)(?:\?f=([\d.]+))?/);
    const r = refeicoesBase.find((x) => x.chave === achado?.[1]);
    if ((!r && !receita) || !navegacao.isReady()) return;
    // Só para paciente com conta e perfil prontos; senão o app abre normalmente.
    const [[, token], [, wizard], [, papel]] = await AsyncStorage.multiGet(["@geladeira:token", "@geladeira:wizardDone", CHAVE_PAPEL]);
    if (!token || !wizard || papel === "nutricionista") return;
    if (receita) {
      navegacao.reset({ index: 1, routes: [{ name: "Home" }, { name: "Receita", params: { id: receita } }] } as never);
      return;
    }
    if (!r) return;
    navegacao.reset({
      index: 1,
      routes: [
        { name: "Home" },
        { name: "Refeicao", params: { chave: r.chave, nome: r.nome, icone: r.icone, fracaoDaMeta: Number(achado?.[2]) || r.fracaoDaMeta } },
      ],
    } as never);
  }

  useEffect(() => {
    const assinatura = Linking.addEventListener("url", ({ url }) => { abrirLink(url); });
    return () => assinatura.remove();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Toque numa notificação: conversa (mensagem nova), sala (lembrete, "entrou") ou agenda (marcada, remarcada, cancelada).
  useEffect(() => {
    return ouvirToquesDeReuniao(async (destino, vinculoId) => {
      const token = await AsyncStorage.getItem("@geladeira:token");
      if (!token) return;
      for (let i = 0; i < 20 && !navegacao.isReady(); i++) await new Promise((r) => setTimeout(r, 250));
      if (!navegacao.isReady()) return;
      const nav = navegacao as any;
      if (destino === "conversa") nav.navigate("Conversa", { vinculoId });
      else if (destino === "sala") nav.navigate("Reuniao", { vinculoId });
      else nav.navigate("AgendaReunioes");
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Com login feito, o aparelho se cadastra para receber os avisos de reunião (silencioso se não der).
  useEffect(() => { if (initialRoute && initialRoute !== "Login") registrarPush(); }, [initialRoute]);

  if (!initialRoute) return null; // splash nativo do Expo continua visível aqui

  return (
    <FeedbackProvider>
    <View style={{ flex: 1 }}>
    <NavigationContainer
      ref={navegacao}
      theme={{
        ...(escuro ? DarkTheme : DefaultTheme),
        colors: { ...(escuro ? DarkTheme : DefaultTheme).colors, background: cores.background, card: cores.surface, text: cores.textPrimary, border: cores.border, primary: cores.primary },
      }}
      onReady={() => {
        rotaAnterior.current = navegacao.getCurrentRoute()?.name;
        Linking.getInitialURL().then(abrirLink); // o app foi aberto pelo widget
      }}
      onStateChange={() => {
        // Toca a transição com o símbolo a cada troca de tela (ir ou voltar).
        const atual = navegacao.getCurrentRoute()?.name;
        const entreAbas = ABAS.includes(rotaAnterior.current ?? "") && ABAS.includes(atual ?? "");
        // Trocar de aba pelo menu inferior é rápido; a cortina é para mudanças de contexto.
        if (rotaAnterior.current && atual && atual !== rotaAnterior.current && !entreAbas) transicao.current?.tocar();
        rotaAnterior.current = atual;
      }}
    >
      <Stack.Navigator
        initialRouteName={initialRoute}
        // A cortina verde cobre a troca; a animação padrão do sistema ficaria brigando com ela.
        screenOptions={{ headerShown: false, animation: "fade", animationDuration: 200 }}
      >
        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="EsqueciSenha" component={EsqueciSenhaScreen} />
        <Stack.Screen name="NutriLogin" component={NutriLoginScreen} />
        <Stack.Screen name="NutriPacientes" component={NutriPacientesScreen} />
        <Stack.Screen name="NutriPaciente" component={NutriPacienteScreen} />
        <Stack.Screen name="Wizard" component={WizardScreen} />
        <Stack.Screen name="Home" component={HomeScreen} />
        <Stack.Screen name="Refeicao" component={RefeicaoScreen} />
        <Stack.Screen name="Historico" component={HistoricoScreen} />
        <Stack.Screen name="Perfil" component={PerfilScreen} />
        <Stack.Screen name="Termos" component={TermosScreen} />
        <Stack.Screen name="Smartwatch" component={SmartwatchScreen} />
        <Stack.Screen name="Lembretes" component={LembretesScreen} />
        <Stack.Screen name="Reuniao" component={ReuniaoScreen} options={{ animation: "slide_from_bottom" }} />
        <Stack.Screen name="AgendaReunioes" component={AgendaReunioesScreen} />
        <Stack.Screen name="Conversa" component={ConversaScreen} />
        <Stack.Screen name="Treino" component={TreinoScreen} />
        <Stack.Screen name="Receita" component={ReceitaScreen} />
        <Stack.Screen name="Receitas" component={ReceitasScreen} />
        <Stack.Screen name="Recompensas" component={RecompensasScreen} />
        <Stack.Screen name="Nutricionistas" component={NutricionistasScreen} />
        <Stack.Screen name="NutriPerfil" component={NutriPerfilScreen} />
      </Stack.Navigator>
    </NavigationContainer>
    <TransicaoLogo ref={transicao} />
    </View>
    </FeedbackProvider>
  );
}

function useLembretesAoAbrir() {
  useEffect(() => {
    reagendarLembretes();
    const assinatura = AppState.addEventListener("change", (estado) => { if (estado === "active") reagendarLembretes(); });
    return () => assinatura.remove();
  }, []);
}

export default function App() {
  useLembretesAoAbrir();
  return (
    <TemaProvider>
      <Principal />
    </TemaProvider>
  );
}
