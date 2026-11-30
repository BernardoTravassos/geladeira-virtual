/**
 * O expo-widgets (Android) só sabe rodar JavaScript quando um botão do widget é tocado; não abre o app.
 * Este ajuste, aplicado depois do `npm install`, faz um botão com target="geladeira://..." abrir o app
 * nesse endereço. Se uma atualização do pacote mudar o arquivo, a instalação falha com aviso, em vez de
 * gerar um APK com os botões mortos.
 */
const fs = require("fs");
const path = require("path");

const arquivo = path.join(
  path.dirname(require.resolve("expo-widgets/package.json")),
  "android/src/main/java/expo/modules/widgets/ExpoWidgetEmittableTree.kt",
);
const ORIGINAL = "props.target?.let { target -> WidgetInteraction(source, target).toGlanceAction(converterContext.applicationContext) }";
const NOVO = `props.target?.let { target ->
      if (target.startsWith("geladeirapainel://")) {
        // geladeira: botão que abre o painel flutuante (modules/widget-agua)
        androidx.glance.appwidget.action.actionStartActivity(
          android.content.Intent()
            .setClassName(converterContext.applicationContext, "expo.modules.widgetagua.PainelActivity")
            .setData(android.net.Uri.parse(target))
            .addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK)
        )
      } else if (target.startsWith("geladeira://")) {
        // geladeira: botão que abre o app
        val appContext = converterContext.applicationContext
        androidx.glance.appwidget.action.actionStartActivity(
          android.content.Intent(android.content.Intent.ACTION_VIEW, android.net.Uri.parse(target))
            .setPackage(appContext.packageName)
            .addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK)
        )
      } else {
        WidgetInteraction(source, target).toGlanceAction(converterContext.applicationContext)
      }
    }`;

// O pacote nunca redesenha o widget sozinho (updatePeriodMillis=0). O mascote muda de humor com o
// horário, então pedimos ao Android para redesenhar a cada 30 minutos (o mínimo que ele permite).
const plugin = path.join(path.dirname(require.resolve("expo-widgets/package.json")), "plugin/build/android/withAndroidWidgetFiles.js");
const xml = fs.readFileSync(plugin, "utf8");
if (!xml.includes('android:updatePeriodMillis="1800000"')) {
  if (!xml.includes('android:updatePeriodMillis="0"')) {
    console.error("patch-expo-widgets: o expo-widgets mudou; revise scripts/patch-expo-widgets.js.");
    process.exit(1);
  }
  fs.writeFileSync(plugin, xml.replace('android:updatePeriodMillis="0"', 'android:updatePeriodMillis="1800000"'));
}

const codigo = fs.readFileSync(arquivo, "utf8");
if (!codigo.includes("geladeirapainel://")) {
  if (!codigo.includes(ORIGINAL)) {
    console.error("patch-expo-widgets: o expo-widgets mudou; revise scripts/patch-expo-widgets.js.");
    process.exit(1);
  }
  fs.writeFileSync(arquivo, codigo.replace(ORIGINAL, NOVO));
  console.log("patch-expo-widgets: botões do widget agora podem abrir o app.");
}
