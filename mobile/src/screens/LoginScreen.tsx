import { useCores } from "../theme/tema";
import type { Cores } from "../theme/colors";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Animated,
  Easing,
  ScrollView,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { degrade } from "../theme/colors";
import { LinearGradient } from "expo-linear-gradient";
import Logo, { type HumorLogo } from "../components/Logo";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { register, getProfile, descreverFalhaDeRede } from "../services/api";
import { VERSAO_TERMOS } from "./TermosScreen";
import { entrar, guardarSessao } from "../services/nutri";
import CampoSenha from "../components/CampoSenha";
import { CHAVE_CONTA, prepararDadosLocais } from "../utils/dadosLocais";
import { sincronizarComLimite } from "../utils/sincronizacao";
import { sincronizarCatalogo } from "../utils/catalogoServidor";
import { Feather } from "@expo/vector-icons";
import { regrasDaSenha, validarEmail, validarSenha } from "../utils/validacao";

function Regra({ ok, texto }: { ok: boolean; texto: string }) {
  const colors = useCores();
  const styles = useMemo(() => criarStyles(colors), [colors]);
  return (
    <View style={styles.regra}>
      <Feather name={ok ? "check-circle" : "circle"} size={14} color={ok ? colors.sucessoTexto : colors.textSecondary} />
      <Text style={[styles.regraTxt, ok && { color: colors.sucessoTexto }]}>{texto}</Text>
    </View>
  );
}

export default function LoginScreen({ navigation }: any) {
  const colors = useCores();
  const styles = useMemo(() => criarStyles(colors), [colors]);
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [modoCadastro, setModoCadastro] = useState(false);
  const [aceitou, setAceitou] = useState(false);
  const [erroTermos, setErroTermos] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [erroEmail, setErroEmail] = useState<string | null>(null);
  const [erroSenha, setErroSenha] = useState<string | null>(null);
  const insets = useSafeAreaInsets();
  const campoSenha = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [foco, setFoco] = useState<"email" | "senha" | null>(null);
  const [voltando, setVoltando] = useState(false);
  const entrada = useRef(new Animated.Value(0)).current;
  const balanco = useRef(new Animated.Value(0)).current;

  // Quem já entrou neste celular encontra o e-mail preenchido (a senha nunca é guardada pelo app).
  useEffect(() => {
    AsyncStorage.getItem(CHAVE_CONTA).then((salvo) => {
      if (!salvo) return;
      setEmail((atual) => atual || salvo);
      setVoltando(true);
    }).catch(() => {});
    Animated.timing(entrada, { toValue: 1, duration: 550, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    const flutua = Animated.loop(
      Animated.sequence([
        Animated.timing(balanco, { toValue: 1, duration: 1600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(balanco, { toValue: 0, duration: 1600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    flutua.start();
    return () => flutua.stop();
  }, [entrada, balanco]);
  const regras = regrasDaSenha(senha);

  async function handleEntrar() {
    // Valida ANTES de chamar o servidor: e-mail no formato padrão e senha com
    // 8+ caracteres e uma maiúscula. Mostra os dois problemas de uma vez.
    const eEmail = validarEmail(email);
    const eSenha = validarSenha(senha);
    setErroEmail(eEmail);
    setErroSenha(eSenha);
    if (eEmail || eSenha) return;
    if (modoCadastro && !aceitou) { setErroTermos(true); return; }

    const emailLimpo = email.trim().toLowerCase();

    setCarregando(true);
    try {
      const { token, papel } = modoCadastro
        ? { token: await register(emailLimpo, senha), papel: "paciente" as const }
        : await entrar(emailLimpo, senha);

      if (modoCadastro) await AsyncStorage.setItem("@geladeira:termos", JSON.stringify({ versao: VERSAO_TERMOS, aceitoEm: new Date().toISOString() }));
      await guardarSessao(token, papel);
      await prepararDadosLocais(emailLimpo, modoCadastro);

      // Conta de nutricionista que entrou pelo login comum: vai para a área dela.
      if (papel === "nutricionista") {
        navigation.replace("NutriPacientes");
        return;
      }

      if (!modoCadastro) await sincronizarComLimite(); // traz do servidor o diário da conta
      sincronizarCatalogo(); // segundo plano: alimentos do banco e os criados pela pessoa

      // Conta nova → perguntas. Conta existente com perfil → tela principal.
      const perfil = modoCadastro ? null : await getProfile();
      if (perfil) {
        await AsyncStorage.setItem("@geladeira:wizardDone", "true");
        navigation.replace("Home");
      } else {
        await AsyncStorage.removeItem("@geladeira:wizardDone");
        navigation.replace("Wizard");
      }
    } catch (erro: any) {
      const falhaDeRede = descreverFalhaDeRede(erro);
      const mensagem =
        erro?.response?.data?.error ||
        (falhaDeRede
          ? "Não consegui falar com o servidor. Confira a internet e tente de novo."
          : "Não foi possível entrar. Tente de novo.");

      // __DEV__ é verdadeiro só rodando pelo Expo; num app publicado o
      // detalhe técnico não aparece para o usuário.
      Alert.alert(
        "Erro",
        __DEV__ && falhaDeRede ? `${mensagem}\n\n[diagnóstico] ${falhaDeRede}` : mensagem
      );
    } finally {
      setCarregando(false);
    }
  }

  const humor: HumorLogo = foco === "senha" ? "segredo" : erroEmail || erroSenha ? "triste" : "feliz";

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <LinearGradient colors={colors.cabecalho} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.hero, { paddingTop: insets.top + 20 }]}>
          <View style={styles.decoracao1} />
          <View style={styles.decoracao2} />
          {/* O mascote reage: fecha os olhos na senha e fica triste com erro */}
          <Animated.View style={{ transform: [{ translateY: balanco.interpolate({ inputRange: [0, 1], outputRange: [0, -7] }) }] }}>
            <Logo tamanho={150} humor={humor} />
          </Animated.View>
          <Text style={styles.title}>{modoCadastro ? "Vamos começar!" : voltando ? "Que bom te ver de novo!" : "Olá! Bem-vindo"}</Text>
          <Text style={styles.subtitle}>
            {modoCadastro ? "Crie sua conta em menos de um minuto" : "Sua geladeira, mais esperta"}
          </Text>
        </LinearGradient>

        <Animated.View
          style={[
            styles.card,
            { paddingBottom: 24 + insets.bottom, opacity: entrada, transform: [{ translateY: entrada.interpolate({ inputRange: [0, 1], outputRange: [40, 0] }) }] },
          ]}
        >
          <View style={styles.abas}>
            {([false, true] as const).map((cadastro) => (
              <TouchableOpacity
                key={String(cadastro)}
                style={[styles.aba, modoCadastro === cadastro && styles.abaAtiva]}
                onPress={() => { setModoCadastro(cadastro); setErroEmail(null); setErroSenha(null); }}
                accessibilityRole="tab"
                accessibilityState={{ selected: modoCadastro === cadastro }}
              >
                <Text style={[styles.abaTxt, modoCadastro === cadastro && styles.abaTxtAtiva]}>{cadastro ? "Criar conta" : "Entrar"}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={[styles.campo, foco === "email" && styles.campoFoco, !!erroEmail && styles.campoErro]}>
            <Feather name="mail" size={18} color={foco === "email" ? colors.primary : colors.textSecondary} />
            <TextInput
              style={styles.input}
              placeholder="Seu e-mail"
              placeholderTextColor={colors.textSecondary}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              textContentType="emailAddress"
              autoComplete="email"
              importantForAutofill="yes"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => campoSenha.current?.focus()}
              onFocus={() => setFoco("email")}
              onBlur={() => setFoco(null)}
              value={email}
              onChangeText={(t) => { setEmail(t); if (erroEmail) setErroEmail(null); }}
            />
          </View>
          {!!erroEmail && <Text style={styles.erro}>{erroEmail}</Text>}
          <CampoSenha
            ref={campoSenha}
            inicio={<Feather name="lock" size={18} color={foco === "senha" ? colors.primary : colors.textSecondary} />}
            style={[styles.campo, foco === "senha" && styles.campoFoco, !!erroSenha && styles.campoErro]}
            placeholder={modoCadastro ? "Crie uma senha" : "Sua senha"}
            textContentType={modoCadastro ? "newPassword" : "password"}
            autoComplete={modoCadastro ? "new-password" : "current-password"}
            importantForAutofill="yes"
            returnKeyType="go"
            onSubmitEditing={handleEntrar}
            onFocus={() => setFoco("senha")}
            onBlur={() => setFoco(null)}
            value={senha}
            onChangeText={(t) => { setSenha(t); if (erroSenha) setErroSenha(null); }}
          />
          {!!erroSenha && <Text style={styles.erro}>{erroSenha}</Text>}
          {/* Ao criar a conta, a lista mostra ao vivo o que falta na senha. */}
          {modoCadastro && senha.length > 0 && (
            <View style={styles.regras}>
              <Regra ok={regras.tamanho} texto="Pelo menos 8 caracteres" />
              <Regra ok={regras.maiuscula} texto="Pelo menos uma letra maiúscula" />
            </View>
          )}

          {/* Só faz sentido para quem já tem conta — no modo cadastro, fica oculto. */}
          {!modoCadastro && (
            <TouchableOpacity style={styles.esqueci} onPress={() => navigation.navigate("EsqueciSenha")} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Text style={styles.link}>Esqueci minha senha</Text>
            </TouchableOpacity>
          )}

          {modoCadastro && (
            <View>
              <TouchableOpacity style={styles.termos} activeOpacity={0.8} onPress={() => { setAceitou((v) => !v); setErroTermos(false); }} accessibilityRole="checkbox" accessibilityState={{ checked: aceitou }}>
                <View style={[styles.caixa, aceitou && styles.caixaOn]}>{aceitou && <Feather name="check" size={14} color={colors.textoSobreMarca} />}</View>
                <Text style={styles.termosTxt}>
                  Li e aceito os <Text style={styles.link} onPress={() => navigation.navigate("Termos")}>Termos e a Política de Privacidade</Text>, e concordo com o uso dos meus dados de saúde para o acompanhamento.
                </Text>
              </TouchableOpacity>
              {erroTermos && <Text style={styles.erro}>Aceite os termos para criar a conta.</Text>}
            </View>
          )}

          <TouchableOpacity style={styles.button} activeOpacity={0.85} onPress={handleEntrar} disabled={carregando} accessibilityRole="button">
            {carregando ? (
              <ActivityIndicator color={colors.textoSobreMarca} />
            ) : (
              <Text style={styles.buttonText}>
                {modoCadastro ? "Criar minha conta" : "Entrar"}
              </Text>
            )}
          </TouchableOpacity>
          <Text style={styles.lembrete}>
            {carregando ? "Pode levar até 1 minuto se o servidor estiver acordando." : "Você continua conectado neste celular."}
          </Text>

          <View style={styles.separador} />

          <TouchableOpacity onPress={() => navigation.navigate("NutriLogin")}>
            <Text style={styles.linkDiscreto}>Sou nutricionista parceiro</Text>
          </TouchableOpacity>
        </Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const criarStyles = (colors: Cores) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  hero: { alignItems: "center", paddingHorizontal: 24, paddingBottom: 46, overflow: "hidden" },
  decoracao1: { position: "absolute", width: 260, height: 260, borderRadius: 130, backgroundColor: "rgba(255,255,255,0.06)", top: -90, right: -70 },
  decoracao2: { position: "absolute", width: 170, height: 170, borderRadius: 85, backgroundColor: "rgba(255,255,255,0.05)", top: 110, left: -60 },
  termos: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  caixa: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: colors.textSecondary, alignItems: "center", justifyContent: "center", marginTop: 1 },
  caixaOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  termosTxt: { flex: 1, fontSize: 13, lineHeight: 19, color: colors.textSecondary },
  title: { fontSize: 28, fontWeight: "900", color: colors.textoSobreMarca, marginTop: 8, textAlign: "center" },
  subtitle: { fontSize: 14, color: "#D9EDE0", marginTop: 4, textAlign: "center" },
  card: { flexGrow: 1, backgroundColor: colors.surface, borderTopLeftRadius: 32, borderTopRightRadius: 32, marginTop: -26, padding: 24, gap: 14 },
  abas: { flexDirection: "row", backgroundColor: colors.fundoSuave, borderRadius: 18, padding: 4 },
  aba: { flex: 1, height: 40, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  abaAtiva: { backgroundColor: colors.surface, elevation: 2, shadowColor: "#000", shadowOpacity: 0.08, shadowRadius: 4, shadowOffset: { width: 0, height: 2 } },
  abaTxt: { fontSize: 14, fontWeight: "700", color: colors.textSecondary },
  abaTxtAtiva: { color: colors.primary },
  campo: { height: 56, flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 2, borderColor: colors.border, borderRadius: 18, paddingLeft: 16, paddingRight: 8, backgroundColor: colors.surface },
  campoFoco: { borderColor: colors.primary },
  campoErro: { borderColor: colors.erroBorda },
  input: { flex: 1, fontSize: 16, color: colors.textPrimary, paddingVertical: 0 },
  esqueci: { alignSelf: "flex-end", marginTop: -4 },
  button: { height: 56, backgroundColor: colors.botao, borderRadius: 18, borderBottomWidth: 5, borderBottomColor: "rgba(0,0,0,0.25)", justifyContent: "center", alignItems: "center", marginTop: 4 },
  buttonText: { color: colors.textoSobreMarca, fontWeight: "800", fontSize: 16 },
  lembrete: { textAlign: "center", fontSize: 12, color: colors.textSecondary, marginTop: -4 },
  link: { color: colors.primary, fontSize: 13, fontWeight: "700" },
  erro: { color: colors.erroTexto, fontSize: 12, lineHeight: 16, marginTop: -8, marginLeft: 4 },
  regras: { gap: 4, marginTop: -4 },
  regra: { flexDirection: "row", alignItems: "center", gap: 6 },
  regraTxt: { fontSize: 12, color: colors.textSecondary },
  separador: { height: 1, backgroundColor: colors.border, marginTop: 8 },
  linkDiscreto: { textAlign: "center", color: colors.textSecondary, fontSize: 13 },
});
