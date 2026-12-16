using GeladeiraVirtual.Api.Autenticacao;
using GeladeiraVirtual.Api.Dados;
using GeladeiraVirtual.Api.Dados.Entidades;
using GeladeiraVirtual.Api.Notificacoes;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;

namespace GeladeiraVirtual.Api.Controllers;

/// <summary>
/// Conversa entre nutricionista e paciente. Só as duas pontas de um vínculo ATIVO leem e escrevem:
/// vínculo encerrado, de terceiros ou inexistente responde o mesmo 404.
/// </summary>
[ApiController]
[Route("messages")]
[Authorize]
public sealed class MensagensController(GeladeiraContext banco, ServicoPush push) : ControllerBase
{
    private const int MaxTexto = 1000;
    private const int PorPagina = 100;

    /// <summary>Quantas mensagens ainda não lidas há em cada conversa minha.</summary>
    [HttpGet("unread")]
    public async Task<IActionResult> NaoLidas()
    {
        var eu = UsuarioId;
        var linhas = await banco.Mensagens.AsNoTracking()
            .Where(m => m.LidaEm == null && m.AutorId != eu && m.Vinculo.Status == "ativo"
                        && (m.Vinculo.NutricionistaId == eu || m.Vinculo.PacienteId == eu))
            .GroupBy(m => m.VinculoId)
            .Select(g => new { vinculoId = g.Key, total = g.Count() })
            .ToListAsync();
        return Ok(linhas);
    }

    /// <summary>As mensagens mais recentes da conversa, em ordem. Abrir marca como lidas as que recebi.</summary>
    [HttpGet("{vinculoId:guid}")]
    public async Task<IActionResult> Listar(Guid vinculoId)
    {
        if (await MeuVinculo(vinculoId) is null) return SemConversa();
        var eu = UsuarioId;

        var agora = Relogio.Agora;
        await banco.Mensagens
            .Where(m => m.VinculoId == vinculoId && m.AutorId != eu && m.LidaEm == null)
            .ExecuteUpdateAsync(s => s.SetProperty(m => m.LidaEm, agora));

        var linhas = await banco.Mensagens.AsNoTracking()
            .Where(m => m.VinculoId == vinculoId)
            .OrderByDescending(m => m.CriadoEm).ThenByDescending(m => m.Id)
            .Take(PorPagina).ToListAsync();
        linhas.Reverse();
        return Ok(linhas.Select(m => Montar(m, eu)));
    }

    [HttpPost("{vinculoId:guid}")]
    [EnableRateLimiting("mensagens")]
    public async Task<IActionResult> Enviar(Guid vinculoId, [FromBody] EnviarMensagemRequest req)
    {
        var vinculo = await MeuVinculo(vinculoId);
        if (vinculo?.PacienteId is null) return SemConversa();
        var eu = UsuarioId;

        var texto = req.Texto?.Trim();
        if (string.IsNullOrEmpty(texto)) return BadRequest(new { error = "Escreva a mensagem." });
        if (texto.Length > MaxTexto) return BadRequest(new { error = $"A mensagem aceita até {MaxTexto} caracteres." });
        if (req.Id == Guid.Empty) return BadRequest(new { error = "Mensagem sem identificação." });

        var existente = await banco.Mensagens.AsNoTracking().SingleOrDefaultAsync(m => m.Id == req.Id);
        if (existente is not null)
            return existente.VinculoId == vinculoId && existente.AutorId == eu
                ? Ok(Montar(existente, eu))
                : Conflict(new { error = "Mensagem repetida." });

        var nova = new Mensagem { Id = req.Id, VinculoId = vinculoId, AutorId = eu, Texto = texto, CriadoEm = Relogio.Agora };
        banco.Mensagens.Add(nova);
        await banco.SaveChangesAsync();

        // O aviso não leva o texto: a conversa é sobre saúde e aparece na tela bloqueada.
        var souNutri = vinculo.NutricionistaId == eu;
        push.Enviar(souNutri ? vinculo.PacienteId.Value : vinculo.NutricionistaId, "Nova mensagem",
            souNutri ? "Sua nutricionista enviou uma mensagem." : "Um paciente enviou uma mensagem.",
            new { tipo = "mensagem", vinculoId }, "mensagens");
        return StatusCode(StatusCodes.Status201Created, Montar(nova, eu));
    }

    private Task<Vinculo?> MeuVinculo(Guid id)
    {
        var eu = UsuarioId;
        return banco.Vinculos.AsNoTracking().SingleOrDefaultAsync(v =>
            v.Id == id && v.Status == "ativo" && (v.NutricionistaId == eu || v.PacienteId == eu));
    }

    private NotFoundObjectResult SemConversa() => NotFound(new { error = "Conversa não encontrada." });

    private static object Montar(Mensagem m, Guid eu) => new
    {
        id = m.Id,
        minha = m.AutorId == eu,
        texto = m.Texto,
        criadoEm = DateTime.SpecifyKind(m.CriadoEm, DateTimeKind.Utc),
        lida = m.LidaEm != null,
    };

    private Guid UsuarioId => Guid.Parse(User.FindFirst(AutenticacaoExtensoes.ClaimUsuarioId)!.Value);
}

public sealed class EnviarMensagemRequest
{
    public Guid Id { get; set; }
    public string? Texto { get; set; }
}
