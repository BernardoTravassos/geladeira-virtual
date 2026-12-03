using System.Globalization;
using System.Text.Json;
using GeladeiraVirtual.Api.Autenticacao;
using GeladeiraVirtual.Api.Dados;
using GeladeiraVirtual.Api.Dados.Entidades;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace GeladeiraVirtual.Api.Controllers;

/// <summary>
/// Recompensas por sequência de dias com refeição registrada.
/// A sequência sai dos registros que o app já sincroniza (/diary), então não dá para
/// "ganhar" um marco sem ter registrado os dias de verdade.
/// </summary>
[ApiController]
[Route("rewards")]
[Authorize]
public sealed class RewardsController(GeladeiraContext banco) : ControllerBase
{
    /// <summary>Marcos de sequência, em dias. O app sabe o prêmio de cada um.</summary>
    private static readonly int[] Marcos = [7, 30, 90, 365];

    /// <summary>Progresso e marcos. `hoje` é o dia local da pessoa (AAAA-MM-DD), pois o servidor não sabe o fuso.</summary>
    [HttpGet]
    public async Task<IActionResult> Obter([FromQuery] string? hoje)
    {
        var (atual, melhor) = await CalcularSequencias(DiaLocal(hoje));
        var resgatados = await banco.Recompensas.AsNoTracking()
            .Where(r => r.UsuarioId == UsuarioId)
            .ToDictionaryAsync(r => r.Marco, r => r.ResgatadoEm);

        return Ok(new
        {
            sequenciaAtual = atual,
            melhorSequencia = melhor,
            marcos = Marcos.Select(m => new
            {
                dias = m,
                conquistado = melhor >= m,
                resgatadoEm = resgatados.TryGetValue(m, out var quando) ? quando : (DateTime?)null,
            }),
        });
    }

    /// <summary>Resgata um marco já alcançado. Repetir o pedido é inofensivo.</summary>
    [HttpPost("{dias:int}/resgatar")]
    public async Task<IActionResult> Resgatar(int dias, [FromQuery] string? hoje)
    {
        if (!Marcos.Contains(dias))
            return BadRequest(new { error = "Marco inválido." });

        var (_, melhor) = await CalcularSequencias(DiaLocal(hoje));
        if (melhor < dias)
            return BadRequest(new { error = "Você ainda não chegou a esse marco." });

        var existente = await banco.Recompensas.FindAsync(UsuarioId, dias);
        if (existente is null)
        {
            existente = new RecompensaResgatada { UsuarioId = UsuarioId, Marco = dias, ResgatadoEm = Relogio.Agora };
            banco.Recompensas.Add(existente);
            await banco.SaveChangesAsync();
        }

        return Ok(new { dias, resgatadoEm = existente.ResgatadoEm });
    }

    /// <summary>Sequência atual (termina hoje ou ontem) e a melhor de sempre.</summary>
    private async Task<(int atual, int melhor)> CalcularSequencias(DateOnly hoje)
    {
        var linhas = await banco.RegistrosDia.AsNoTracking()
            .Where(r => r.UsuarioId == UsuarioId && r.Tipo == "refeicoes")
            .Select(r => new { r.Data, r.Conteudo })
            .ToListAsync();

        // O app guarda um objeto por dia, com uma chave por refeição registrada: vazio não conta.
        var dias = linhas.Where(l => TemRefeicao(l.Conteudo)).Select(l => l.Data).Distinct().Order().ToList();

        int melhor = 0, corrida = 0;
        DateOnly? anterior = null;
        foreach (var d in dias)
        {
            corrida = anterior is not null && d == anterior.Value.AddDays(1) ? corrida + 1 : 1;
            melhor = Math.Max(melhor, corrida);
            anterior = d;
        }

        // Só vale como "atual" se a última corrida terminou hoje ou ontem.
        var atual = anterior is not null && anterior.Value >= hoje.AddDays(-1) && anterior.Value <= hoje ? corrida : 0;
        return (atual, melhor);
    }

    private static bool TemRefeicao(string conteudo)
    {
        try
        {
            using var json = JsonDocument.Parse(conteudo);
            return json.RootElement.ValueKind == JsonValueKind.Object && json.RootElement.EnumerateObject().Any();
        }
        catch (JsonException) { return false; }
    }

    private static DateOnly DiaLocal(string? texto) =>
        DateOnly.TryParseExact(texto, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var d)
            ? d : DateOnly.FromDateTime(DateTime.UtcNow);

    private Guid UsuarioId =>
        Guid.Parse(User.FindFirst(AutenticacaoExtensoes.ClaimUsuarioId)!.Value);
}
