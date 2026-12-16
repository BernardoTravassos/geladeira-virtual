using System.Net.Http.Json;
using GeladeiraVirtual.Api.Dados;
using Microsoft.EntityFrameworkCore;

namespace GeladeiraVirtual.Api.Notificacoes;

/// <summary>
/// Notificações para o celular pela API de push do Expo. É "melhor esforço": se a pessoa não tem aparelho
/// cadastrado, ou o push não está configurado no app (Android exige o Firebase), nada acontece e nada quebra.
/// </summary>
public sealed class ServicoPush(IHttpClientFactory http, IServiceScopeFactory escopos, ILogger<ServicoPush> log)
{
    private const string Endereco = "https://exp.host/--/api/v2/push/send";

    /// <summary>Dispara sem esperar: a requisição que gerou o aviso não deve depender do Expo estar no ar.</summary>
    public void Enviar(Guid usuarioId, string titulo, string corpo, object? dados = null, string canal = "reunioes") =>
        _ = Task.Run(() => EnviarAsync(usuarioId, titulo, corpo, dados, canal));

    private async Task EnviarAsync(Guid usuarioId, string titulo, string corpo, object? dados, string canal)
    {
        try
        {
            using var escopo = escopos.CreateScope();
            var banco = escopo.ServiceProvider.GetRequiredService<GeladeiraContext>();
            var tokens = await banco.DispositivosPush.AsNoTracking().Where(d => d.UsuarioId == usuarioId).Select(d => d.Token).ToListAsync();
            if (tokens.Count == 0) return;

            var mensagens = tokens.Select(t => new { to = t, title = titulo, body = corpo, data = dados, sound = "default", channelId = canal, priority = "high" });
            using var cliente = http.CreateClient();
            cliente.Timeout = TimeSpan.FromSeconds(10);
            using var resp = await cliente.PostAsJsonAsync(Endereco, mensagens);
            if (!resp.IsSuccessStatusCode) { log.LogWarning("Push recusado pelo Expo: {Status}", (int)resp.StatusCode); return; }

            // Aparelho que desinstalou o app: o Expo avisa e o token sai da base.
            var corpoResp = await resp.Content.ReadFromJsonAsync<RespostaExpo>();
            var mortos = new List<string>();
            for (var i = 0; i < (corpoResp?.Data?.Count ?? 0) && i < tokens.Count; i++)
                if (corpoResp!.Data![i].Details?.Error == "DeviceNotRegistered") mortos.Add(tokens[i]);
            if (mortos.Count > 0) await banco.DispositivosPush.Where(d => mortos.Contains(d.Token)).ExecuteDeleteAsync();
        }
        catch (Exception e)
        {
            log.LogWarning(e, "Falha ao enviar push");
        }
    }

    private sealed record RespostaExpo(List<Ticket>? Data);
    private sealed record Ticket(string? Status, Detalhe? Details);
    private sealed record Detalhe(string? Error);
}
