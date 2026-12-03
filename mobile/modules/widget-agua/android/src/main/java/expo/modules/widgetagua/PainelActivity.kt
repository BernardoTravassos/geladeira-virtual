package expo.modules.widgetagua

import android.app.Activity
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Bundle
import android.view.Gravity
import android.view.HapticFeedbackConstants
import android.view.View
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.view.animation.OvershootInterpolator
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.ScrollView
import android.widget.SeekBar
import android.widget.TextView
import org.json.JSONArray
import org.json.JSONObject
import java.text.NumberFormat
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

/**
 * Painel aberto pelo widget: água (com desfazer e quantidade livre), calorias e refeições que faltam.
 * Lê e grava o MESMO estado do widget (ver src/widgets/AguaWidget.tsx, que explica cada campo);
 * o app aplica as `ops` quando for aberto. As regras de somar e desfazer precisam ser iguais lá e aqui.
 */
class PainelActivity : Activity() {
  private val verde = Color.parseColor("#1F5D3A")
  private val verdeSuave = Color.parseColor("#E4F0E0")
  private val cinza = Color.parseColor("#6B756E")
  private val aguaSuave = Color.parseColor("#DCF0FC")
  private val aguaTexto = Color.parseColor("#12699B")
  private val laranja = Color.parseColor("#FF7A45")
  private var escolhido = 300

  private val prefs by lazy { getSharedPreferences("expo.modules.widgets", Context.MODE_PRIVATE) }
  private val chave = "__expo_widgets_AguaWidget_props"

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    desenhar(animar = true)
  }

  private fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()
  private fun hoje() = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
  private fun litros(ml: Int) = String.format(Locale("pt", "BR"), "%.2f L", ml / 1000.0)
  private fun milhar(n: Int) = NumberFormat.getIntegerInstance(Locale("pt", "BR")).format(n)

  /** Estado do widget já "virado" para hoje. */
  private fun estado(): JSONObject {
    val s = runCatching { JSONObject(prefs.getString(chave, null) ?: "{}") }.getOrDefault(JSONObject())
    if (s.optString("dia").isNotEmpty() && s.optString("dia") != hoje()) {
      s.put("goles", JSONArray()).put("kcal", 0)
      val refs = s.optJSONArray("refs")
      if (refs != null) for (i in 0 until refs.length()) refs.getJSONObject(i).put("ok", false)
    }
    s.put("dia", hoje())
    if (!s.has("goles")) s.put("goles", JSONArray())
    if (!s.has("ops")) s.put("ops", JSONArray())
    return s
  }

  private val outros = listOf("DiaWidget", "KcalWidget", "RefeicoesWidget", "AguaMiniWidget", "TreinoWidget", "SugestaoWidget", "SequenciaWidget")

  private fun salvar(s: JSONObject) {
    // Os outros widgets mostram os mesmos números; `ops` só vale no widget principal.
    val copia = JSONObject(s.toString()).put("ops", JSONArray())
    prefs.edit().apply {
      putString(chave, s.toString())
      outros.forEach { putString("__expo_widgets_${it}_props", copia.toString()) }
    }.commit()
    // Pede ao Android para redesenhar os widgets com os números novos.
    val manager = AppWidgetManager.getInstance(this)
    for (nome in listOf("AguaWidget") + outros) {
      val provedor = ComponentName(packageName, "$packageName.${nome}Provider")
      val ids = manager.getAppWidgetIds(provedor)
      if (ids.isEmpty()) continue
      sendBroadcast(
        Intent(AppWidgetManager.ACTION_APPWIDGET_UPDATE)
          .setComponent(provedor)
          .putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids)
      )
    }
  }

  private fun beber(ml: Int) {
    val s = estado()
    s.getJSONArray("goles").put(ml)
    s.getJSONArray("ops").put(JSONObject().put("d", hoje()).put("ml", ml))
    salvar(s)
    desenhar()
  }

  private fun desfazer() {
    val s = estado()
    val goles = s.getJSONArray("goles")
    if (goles.length() == 0) return
    val ml = goles.getInt(goles.length() - 1)
    goles.remove(goles.length() - 1)
    val ops = s.getJSONArray("ops")
    val ultima = if (ops.length() > 0) ops.getJSONObject(ops.length() - 1) else null
    // Gole que o app ainda nem viu: basta esquecer. Senão, o app precisa apagar também.
    if (ultima != null && ultima.optString("d") == hoje() && ultima.optInt("ml") == ml) ops.remove(ops.length() - 1)
    else ops.put(JSONObject().put("d", hoje()).put("ml", -ml))
    salvar(s)
    desenhar()
  }

  private fun fundo(cor: Int, raio: Int) = GradientDrawable().apply {
    setColor(cor)
    cornerRadius = dp(raio).toFloat()
  }

  private fun texto(t: String, sp: Float, cor: Int, negrito: Boolean = false) = TextView(this).apply {
    text = t
    textSize = sp
    setTextColor(cor)
    gravity = Gravity.CENTER
    if (negrito) typeface = Typeface.DEFAULT_BOLD
  }

  private fun botao(t: String, corFundo: Int, cor: Int, toque: () -> Unit) = texto(t, 14f, cor, true).apply {
    background = fundo(corFundo, 18)
    setPadding(dp(8), dp(12), dp(8), dp(12))
    isClickable = true
    setOnClickListener {
      it.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP)
      toque()
    }
  }

  private fun barra(fracao: Float, cor: Int, trilho: Int) = ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal).apply {
    max = 1000
    progress = (fracao.coerceIn(0f, 1f) * 1000).toInt()
    progressTintList = ColorStateList.valueOf(cor)
    progressBackgroundTintList = ColorStateList.valueOf(trilho)
    scaleY = 2.2f
  }

  private fun linha(vistas: List<View>) = LinearLayout(this).apply {
    orientation = LinearLayout.HORIZONTAL
    vistas.forEachIndexed { i, v ->
      addView(v, LinearLayout.LayoutParams(0, WRAP_CONTENT, 1f).apply { if (i > 0) leftMargin = dp(8) })
    }
  }

  private fun LinearLayout.por(v: View, topo: Int = 0) =
    addView(v, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT).apply { topMargin = dp(topo) })

  private fun abrirApp(url: String) {
    startActivity(
      Intent(Intent.ACTION_VIEW, Uri.parse(url)).setPackage(packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    )
    finish()
  }

  private fun desenhar(animar: Boolean = false) {
    val s = estado()
    val goles = s.getJSONArray("goles")
    val total = (0 until goles.length()).sumOf { goles.getInt(it) }
    val meta = s.optInt("meta", 2500)

    val corpo = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      setPadding(dp(14), dp(14), dp(14), dp(18))
    }

    val metaKcal = s.optInt("metaKcal", 0)
    val refs = s.optJSONArray("refs")
    val lista = if (refs == null) emptyList() else (0 until refs.length()).map { refs.getJSONObject(it) }

    // Humor do mascote: as mesmas regras de src/widgets/AguaWidget.tsx.
    val agora = Calendar.getInstance()
    val minutos = agora.get(Calendar.HOUR_OF_DAY) * 60 + agora.get(Calendar.MINUTE)
    val limites = listOf("cafe" to 9 * 60, "almoco" to 14 * 60, "jantar" to 21 * 60)
    fun falta(c: String) = lista.any { it.optString("c") == c && !it.optBoolean("ok") }
    val esquecida = limites.lastOrNull { minutos >= it.second && falta(it.first) }?.first
    val esperado = meta * ((minutos - 8 * 60) / (12.0 * 60)).coerceIn(0.0, 1.0)
    val completo = lista.isNotEmpty() && limites.none { falta(it.first) } && total >= meta
    val humor = when {
      lista.isEmpty() -> "feliz"
      esquecida != null -> "triste"
      total < esperado * 0.6 -> "sede"
      completo -> "festa"
      else -> "feliz"
    }
    val frase = when {
      lista.isEmpty() -> "Abra o app!"
      humor == "triste" -> "Esqueceu ${mapOf("cafe" to "o café", "almoco" to "o almoço", "jantar" to "o jantar")[esquecida]}?"
      humor == "sede" -> "Tô com sede!"
      humor == "festa" -> "Dia perfeito! 🎉"
      else -> "Tudo em dia!"
    }
    val corHumor = Color.parseColor(mapOf("triste" to "#5566C9", "sede" to "#1B8DC4", "festa" to "#EF6C2F")[humor] ?: "#2F8F57")

    val topo = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      background = fundo(corHumor, 24)
      setPadding(dp(14), dp(10), dp(14), 0)
    }
    topo.por(texto("✕", 18f, Color.WHITE).apply {
      gravity = Gravity.END
      contentDescription = "Fechar"
      setOnClickListener { finish() }
    })
    topo.por(texto(frase, 20f, Color.WHITE, true))
    topo.addView(ImageView(this).apply {
      setImageResource(resources.getIdentifier("mascote_$humor", "drawable", packageName))
      importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
    }, LinearLayout.LayoutParams(dp(160), dp(99)).apply { gravity = Gravity.CENTER_HORIZONTAL })
    corpo.por(topo)

    // Atalhos: cada refeição que falta abre direto o cadastro dela.
    if (metaKcal > 0 && lista.isNotEmpty()) {
      val nomes = mapOf(
        "cafe" to "Café da manhã", "lanche-manha" to "Lanche da manhã", "almoco" to "Almoço",
        "lanche-tarde" to "Lanche da tarde", "jantar" to "Jantar", "ceia" to "Ceia"
      )
      val faltam = lista.filter { !it.optBoolean("ok") }
      corpo.por(texto(if (faltam.isEmpty()) "Todas as refeições registradas ✅" else "Registrar agora", 15f, verde, true), 14)
      faltam.chunked(2).forEach { par ->
        corpo.por(linha(par.map { r ->
          val c = r.getString("c")
          val atrasada = limites.any { it.first == c && minutos >= it.second }
          botao(
            "+ ${nomes[c] ?: c}",
            Color.parseColor(if (atrasada) "#FF7A45" else "#FFE9DF"),
            if (atrasada) Color.WHITE else Color.parseColor("#A8431B")
          ) { abrirApp("geladeira://refeicao/$c?f=${r.optDouble("f", 0.2)}") }.apply { textSize = 13f }
        }), 8)
      }
      val kcal = s.optInt("kcal", 0)
      corpo.por(texto("${milhar(kcal)} de ${milhar(metaKcal)} kcal", 14f, if (kcal > metaKcal) laranja else verde, true), 16)
      corpo.por(barra(kcal / metaKcal.toFloat(), if (kcal > metaKcal) laranja else Color.parseColor("#3E8E5F"), verdeSuave), 6)
    } else {
      corpo.por(botao("Abrir o app para ver as refeições", verdeSuave, verde) { abrirApp("geladeira://inicio") }, 14)
    }

    // Água
    corpo.por(texto("💧 ${litros(total)}", 24f, verde, true), 18)
    corpo.por(texto(if (total < meta) "de ${litros(meta)} · faltam ${litros(meta - total)}" else "Meta de água batida! 🎉", 13f, cinza))
    corpo.por(barra(total / meta.toFloat(), Color.parseColor("#35A7E8"), aguaSuave), 8)

    corpo.por(linha(listOf(200 to "🥛", 300 to "🥤", 500 to "🍶").map { (ml, icone) ->
      botao("$icone\n+$ml ml", aguaSuave, aguaTexto) { beber(ml) }
    }), 16)

    // Outra quantidade: arrasta e confirma.
    val adicionar = botao("Adicionar $escolhido ml", verde, Color.WHITE) { beber(escolhido) }
    val controle = SeekBar(this).apply {
      max = 19 // 50 a 1000 ml, de 50 em 50
      progress = escolhido / 50 - 1
      progressTintList = ColorStateList.valueOf(Color.parseColor("#35A7E8"))
      thumbTintList = ColorStateList.valueOf(verde)
      contentDescription = "Outra quantidade de água"
      setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
        override fun onProgressChanged(barra: SeekBar?, valor: Int, doUsuario: Boolean) {
          escolhido = (valor + 1) * 50
          adicionar.text = "Adicionar $escolhido ml"
        }
        override fun onStartTrackingTouch(barra: SeekBar?) {}
        override fun onStopTrackingTouch(barra: SeekBar?) {}
      })
    }
    corpo.por(controle, 14)
    corpo.por(adicionar, 6)
    if (goles.length() > 0) {
      corpo.por(botao("↩ Desfazer ${goles.getInt(goles.length() - 1)} ml", Color.parseColor("#F0EEE6"), cinza) { desfazer() }, 8)
    }

    val cartao = ScrollView(this).apply {
      background = fundo(Color.parseColor("#FAF9F4"), 30)
      clipToOutline = true
      isVerticalScrollBarEnabled = false
      isClickable = true // tocar no cartão não fecha
      addView(corpo)
    }
    val tela = FrameLayout(this).apply {
      setBackgroundColor(Color.parseColor("#99000000"))
      setOnClickListener { finish() }
      setPadding(dp(18), dp(40), dp(18), dp(40))
      addView(cartao, FrameLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT, Gravity.CENTER))
    }
    setContentView(tela)

    if (animar) {
      cartao.alpha = 0f
      cartao.scaleX = 0.45f
      cartao.scaleY = 0.45f
      cartao.animate().alpha(1f).scaleX(1f).scaleY(1f).setDuration(320).setInterpolator(OvershootInterpolator(1.1f)).start()
    }
  }
}
