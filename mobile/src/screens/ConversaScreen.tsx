import React, { useMemo } from "react";
import { KeyboardAvoidingView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useIsFocused } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Conversa from "../components/Conversa";
import { useCores } from "../theme/tema";
import type { Cores } from "../theme/colors";

export default function ConversaScreen({ route, navigation }: any) {
  const colors = useCores();
  const styles = useMemo(() => criarStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  const emFoco = useIsFocused();
  const { vinculoId, nome } = route.params;

  return (
    <KeyboardAvoidingView style={styles.tela} behavior="padding">
      <View style={[styles.topo, { paddingTop: insets.top + 12 }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }} accessibilityLabel="Voltar">
          <Feather name="arrow-left" size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.nome} numberOfLines={1}>{nome ?? "Conversa"}</Text>
      </View>
      <View style={{ flex: 1, paddingBottom: insets.bottom }}>
        <Conversa vinculoId={vinculoId} ativa={emFoco} dica="Nenhuma mensagem ainda. Escreva a primeira." />
      </View>
    </KeyboardAvoidingView>
  );
}

const criarStyles = (colors: Cores) =>
  StyleSheet.create({
    tela: { flex: 1, backgroundColor: colors.background },
    topo: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 16, paddingBottom: 12, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border },
    nome: { flex: 1, fontSize: 17, fontWeight: "800", color: colors.textPrimary },
  });
