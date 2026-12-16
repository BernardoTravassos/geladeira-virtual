import React, { useMemo } from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import FundoVivo from "../components/FundoVivo";
import { useCores } from "../theme/tema";
import { vidro, type Cores } from "../theme/colors";

/** Versão dos textos abaixo. Mude ao alterar o conteúdo para pedir o aceite de novo. */
export const VERSAO_TERMOS = "2026-12-10";

/**
 * E-mail para a pessoa exercer os direitos da LGPD. Preencha antes de publicar:
 * enquanto estiver vazio, a linha de contato não aparece.
 */
const EMAIL_CONTATO = "";

const SECOES: { titulo: string; itens: string[] }[] = [
  {
    titulo: "O que é o Geladeira Virtual",
    itens: [
      "Um aplicativo de acompanhamento alimentar: você registra refeições, água e treinos, e o app calcula metas e estimativas. Os números são aproximados e não substituem consulta com nutricionista ou médico.",
    ],
  },
  {
    titulo: "Quais dados coletamos",
    itens: [
      "Mensagens: o que você e a sua nutricionista escrevem na conversa do app fica guardado no servidor, visível só para os dois, e é apagado se uma das contas for excluída.",
      "Conta: e-mail e senha (a senha é guardada de forma criptografada, nunca em texto).",
      "Perfil: nome, idade, sexo, altura, peso, objetivo, rotina e treino, intolerâncias, e, se você informar, percentual de gordura, gestação e condições de saúde. Esses são dados de saúde, considerados sensíveis pela LGPD.",
      "Uso: refeições, água, treinos, lembretes e recompensas.",
      "Atividade do relógio, se você conectar o Health Connect: passos, calorias gastas e exercícios.",
      "Fotos de pratos, só quando você tira uma para o app reconhecer os alimentos.",
    ],
  },
  {
    titulo: "Para que usamos",
    itens: [
      "Calcular suas metas, mostrar seu histórico e personalizar o acompanhamento.",
      "Reconhecer alimentos em fotos. A foto é enviada a um serviço de inteligência artificial (Anthropic) apenas para essa análise e não é guardada por nós.",
      "Permitir a reunião por vídeo com seu nutricionista. O vídeo e o áudio passam por um serviço de chamadas (LiveKit) e o app não os grava.",
    ],
  },
  {
    titulo: "Com quem compartilhamos",
    itens: [
      "Com o seu nutricionista, somente se você aceitar o vínculo com ele. Ele passa a ver seu perfil, seu diário e seus treinos, e pode editar seu plano, suas metas e seus registros durante o acompanhamento.",
      "Com os prestadores que fazem o app funcionar (hospedagem, banco de dados, envio de e-mail, inteligência artificial e chamadas de vídeo), apenas no necessário.",
      "Não vendemos seus dados nem os usamos para publicidade.",
    ],
  },
  {
    titulo: "Seus direitos",
    itens: [
      "Você pode ver e corrigir seus dados no Perfil.",
      "Pode excluir a conta e todos os seus dados a qualquer momento em Perfil → Excluir minha conta. A exclusão é imediata e não tem volta.",
      "Pode encerrar o vínculo com seu nutricionista quando quiser.",
      "Pode retirar o consentimento excluindo a conta. Para outros pedidos previstos na LGPD (acesso, portabilidade, informação), fale com a gente.",
    ],
  },
  {
    titulo: "Versão de testes",
    itens: [
      "Esta é uma versão de testes. Podem existir erros, e dados podem ser apagados durante o período de testes. Não use o app para decisões médicas.",
    ],
  },
];

/** Termos de uso e política de privacidade. Texto base: revise com um advogado antes de lançar. */
export default function TermosScreen({ navigation }: any) {
  const colors = useCores();
  const styles = useMemo(() => criarStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.tela}>
      <FundoVivo />
      <View style={[styles.topo, { paddingTop: insets.top + 10 }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} accessibilityLabel="Voltar" hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <Feather name="arrow-left" size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.titulo}>Termos e privacidade</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 + insets.bottom, gap: 14 }} showsVerticalScrollIndicator={false}>
        {SECOES.map((s) => (
          <View key={s.titulo} style={styles.card}>
            <Text style={styles.secao}>{s.titulo}</Text>
            {s.itens.map((t, i) => <Text key={i} style={styles.texto}>{s.itens.length > 1 ? "• " : ""}{t}</Text>)}
          </View>
        ))}
        {!!EMAIL_CONTATO && <Text style={styles.nota}>Contato para pedidos sobre seus dados: {EMAIL_CONTATO}</Text>}
        <Text style={styles.nota}>Versão {VERSAO_TERMOS}</Text>
      </ScrollView>
    </View>
  );
}

const criarStyles = (colors: Cores) => StyleSheet.create({
  tela: { flex: 1, backgroundColor: colors.surface },
  topo: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 20, paddingBottom: 10 },
  titulo: { fontSize: 20, fontWeight: "800", color: colors.textPrimary },
  card: { ...vidro(colors), borderRadius: 18, padding: 16, gap: 8 },
  secao: { fontSize: 15, fontWeight: "800", color: colors.textPrimary },
  texto: { fontSize: 14, lineHeight: 21, color: colors.textSecondary },
  nota: { fontSize: 12, color: colors.textSecondary, textAlign: "center" },
});
