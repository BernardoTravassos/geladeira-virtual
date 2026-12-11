using System.Globalization;
using System.Text.Json;
using GeladeiraVirtual.Api.Autenticacao;
using GeladeiraVirtual.Api.Dados;
using GeladeiraVirtual.Api.Dados.Entidades;
using GeladeiraVirtual.Api.Midia;
using GeladeiraVirtual.Api.Notificacoes;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace GeladeiraVirtual.Api.Controllers;

/// <summary>
/// Agenda e histórico das reuniões. O nutricionista marca, remarca e cancela; o paciente vê, recebe aviso
/// e também pode cancelar. Reuniões "avulsas" (alguém entrou na sala sem marcar) também entram no histórico.
/// </summary>
[ApiController]
[Route("meetings")]
[Authorize]
public sealed class AgendaReunioesController(GeladeiraContext banco, ServicoPush push, ServicoMidia midia) : ControllerBase
{
    private const int MaxMarcadasPorVinculo = 20;
    private const int MaxAntecedenciaDias = 180;
    /// <summary>Reunião em andamento há mais que isto é considerada abandonada (o app fechou sem avisar).</summary>
    private static readonly TimeSpan Abandono = TimeSpan.FromHours(6);

    /// <summary>Próximas reuniões e histórico (as 50 mais recentes), de quem está logado.</summary>
    [HttpGet]
    public async Task<IActionResult> Listar()
    {
        var agora = Relogio.Agora;
        await banco.Reunioes
            .Where(r => (r.NutricionistaId == UsuarioId || r.PacienteId == UsuarioId) && r.Status == "em_andamento" && r.IniciadaEm < agora - Abandono)
            .ExecuteUpdateAsync(s => s.SetProperty(r => r.Status, "concluida").SetProperty(r => r.EncerradaEm, agora));

        var minhas = await banco.Reunioes.AsNoTracking()
            .Where(r => r.NutricionistaId == UsuarioId || r.PacienteId == UsuarioId)
            .OrderByDescending(r => r.AgendadaPara).Take(120).ToListAsync();

        var nutris = minhas.Select(r => r.NutricionistaId).Distinct().ToList();
        var pacs = minhas.Select(r => r.PacienteId).Distinct().ToList();
        var nomesNutri = await banco.Nutricionistas.AsNoTracking().Where(n => nutris.Contains(n.UsuarioId)).ToDictionaryAsync(n => n.UsuarioId, n => new { n.Nome, n.FotoChave });
        var nomesPac = await banco.Perfis.AsNoTracking().Where(p => pacs.Contains(p.UsuarioId)).ToDictionaryAsync(p => p.UsuarioId, p => p.Nome);

        object Montar(Reuniao r)
        {
            var souNutri = r.NutricionistaId == UsuarioId;
            var status = Situacao(r, agora);
            return new
            {
                id = r.Id, vinculoId = r.VinculoId, quando = U(r.AgendadaPara), duracaoMin = r.DuracaoMin, status,
                observacao = r.Observacao, avulsa = r.Avulsa, duracaoSeg = r.DuracaoSeg,
                iniciadaEm = r.IniciadaEm is null ? (DateTime?)null : U(r.IniciadaEm.Value),
                resumo = r.Resumo,
                papel = souNutri ? "nutricionista" : "paciente",
                outro = souNutri
                    ? new { id = r.PacienteId, nome = nomesPac.GetValueOrDefault(r.PacienteId) ?? "Paciente", fotoUrl = (string?)null }
                    : new { id = r.NutricionistaId, nome = nomesNutri.GetValueOrDefault(r.NutricionistaId)?.Nome ?? "Nutricionista", fotoUrl = midia.UrlPublicaDe(nomesNutri.GetValueOrDefault(r.NutricionistaId)?.FotoChave) },
            };
        }

        var proximas = minhas.Where(r => Situacao(r, agora) is "agendada" or "em_andamento").OrderBy(r => r.AgendadaPara).Select(Montar);
        var historico = minhas.Where(r => Situacao(r, agora) is not ("agendada" or "em_andamento")).Take(50).Select(Montar);
        return Ok(new { proximas, historico });
    }

    /// <summary>O nutricionista marca uma reunião com um paciente dele. O paciente é avisado.</summary>
    [HttpPost]
    public async Task<IActionResult> Marcar([FromBody] MarcarReuniaoRequest req)
    {
        var vinculo = await banco.Vinculos.AsNoTracking().SingleOrDefaultAsync(v => v.Id == req.VinculoId && v.NutricionistaId == UsuarioId && v.Status == "ativo");
        if (vinculo?.PacienteId is null) return NotFound(new { error = "Paciente não encontrado." });

        var erro = Validar(req.Quando, req.DuracaoMin, req.Observacao, out var inicio);
        if (erro is not null) return BadRequest(new { error = erro });

        var marcadas = await banco.Reunioes.CountAsync(r => r.VinculoId == vinculo.Id && r.Status == "agendada");
        if (marcadas >= MaxMarcadasPorVinculo) return BadRequest(new { error = "Já há reuniões demais marcadas com este paciente." });
        if (await Conflito(inicio, req.DuracaoMin, null) is { } c) return Conflict(new { error = $"Você já tem outra reunião nesse horário." });

        var r = new Reuniao
        {
            VinculoId = vinculo.Id, NutricionistaId = UsuarioId, PacienteId = vinculo.PacienteId.Value,
            AgendadaPara = inicio, DuracaoMin = req.DuracaoMin, Observacao = Limpar(req.Observacao), CriadoEm = Relogio.Agora,
        };
        banco.Reunioes.Add(r);
        await banco.SaveChangesAsync();
        push.Enviar(r.PacienteId, "Reunião agendada", "Sua nutricionista marcou uma reunião com você. Toque para ver o horário.", new { tipo = "reuniao", reuniaoId = r.Id, vinculoId = r.VinculoId });
        return StatusCode(StatusCodes.Status201Created, new { id = r.Id });
    }

    /// <summary>Muda o horário, a duração ou o recado. Só o nutricionista, e só enquanto estiver marcada.</summary>
    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Remarcar(Guid id, [FromBody] MarcarReuniaoRequest req)
    {
        var r = await banco.Reunioes.SingleOrDefaultAsync(x => x.Id == id && x.NutricionistaId == UsuarioId && x.Status == "agendada");
        if (r is null) return NotFound(new { error = "Reunião não encontrada ou já iniciada." });

        var erro = Validar(req.Quando, req.DuracaoMin, req.Observacao, out var inicio);
        if (erro is not null) return BadRequest(new { error = erro });
        if (await Conflito(inicio, req.DuracaoMin, r.Id) is { } c) return Conflict(new { error = $"Você já tem outra reunião nesse horário." });

        var mudouHorario = r.AgendadaPara != inicio;
        r.AgendadaPara = inicio; r.DuracaoMin = req.DuracaoMin; r.Observacao = Limpar(req.Observacao);
        await banco.SaveChangesAsync();
        if (mudouHorario) push.Enviar(r.PacienteId, "Reunião remarcada", "Sua nutricionista mudou o horário da reunião. Toque para ver.", new { tipo = "reuniao", reuniaoId = r.Id, vinculoId = r.VinculoId });
        return NoContent();
    }

    /// <summary>Cancela (os dois lados podem). Fica no histórico como cancelada.</summary>
    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Cancelar(Guid id)
    {
        var r = await banco.Reunioes.SingleOrDefaultAsync(x => x.Id == id && (x.NutricionistaId == UsuarioId || x.PacienteId == UsuarioId) && x.Status == "agendada");
        if (r is null) return NotFound(new { error = "Reunião não encontrada ou já iniciada." });
        r.Status = "cancelada"; r.CanceladaPor = UsuarioId; r.EncerradaEm = Relogio.Agora;
        await banco.SaveChangesAsync();
        var outro = r.NutricionistaId == UsuarioId ? r.PacienteId : r.NutricionistaId;
        push.Enviar(outro, "Reunião cancelada", r.NutricionistaId == UsuarioId ? "Sua nutricionista cancelou a reunião." : "O paciente cancelou a reunião.", new { tipo = "reuniao", reuniaoId = r.Id, vinculoId = r.VinculoId });
        return NoContent();
    }

    /// <summary>Fecha a reunião e guarda a duração. O resumo só vale se vier do nutricionista.</summary>
    [HttpPost("{id:guid}/end")]
    public async Task<IActionResult> Encerrar(Guid id, [FromBody] EncerrarReuniaoRequest req)
    {
        var r = await banco.Reunioes.SingleOrDefaultAsync(x => x.Id == id && (x.NutricionistaId == UsuarioId || x.PacienteId == UsuarioId));
        if (r is null) return NotFound(new { error = "Reunião não encontrada." });
        if (r.Status != "em_andamento") return NoContent(); // repetir o pedido é inofensivo

        if (req.Resumo is not null && r.NutricionistaId == UsuarioId)
        {
            if (req.Resumo.Length > 16 * 1024) return BadRequest(new { error = "Resumo grande demais." });
            try { JsonDocument.Parse(req.Resumo).Dispose(); } catch (JsonException) { return BadRequest(new { error = "Resumo inválido." }); }
            r.Resumo = req.Resumo;
        }
        r.Status = "concluida";
        r.EncerradaEm = Relogio.Agora;
        r.DuracaoSeg = Math.Clamp(req.DuracaoSeg, 0, 6 * 3600);
        await banco.SaveChangesAsync();
        return NoContent();
    }

    // ───────────── notificações no aparelho ─────────────

    /// <summary>Cadastra o aparelho para receber avisos (token do Expo Push). Repetir é inofensivo.</summary>
    [HttpPost("/devices")]
    public async Task<IActionResult> CadastrarAparelho([FromBody] AparelhoRequest req)
    {
        var token = req.Token?.Trim();
        if (string.IsNullOrEmpty(token) || token.Length > 200 || !token.StartsWith("ExponentPushToken[") && !token.StartsWith("ExpoPushToken["))
            return BadRequest(new { error = "Token inválido." });
        var d = await banco.DispositivosPush.SingleOrDefaultAsync(x => x.Token == token);
        if (d is null) banco.DispositivosPush.Add(d = new DispositivoPush { Token = token });
        d.UsuarioId = UsuarioId; // o aparelho passa a ser de quem entrou por último
        d.Plataforma = req.Plataforma is { Length: <= 12 } p ? p : null;
        d.AtualizadoEm = Relogio.Agora;
        await banco.SaveChangesAsync();
        return NoContent();
    }

    [HttpDelete("/devices")]
    public async Task<IActionResult> RemoverAparelho([FromQuery] string token)
    {
        await banco.DispositivosPush.Where(x => x.Token == token && x.UsuarioId == UsuarioId).ExecuteDeleteAsync();
        return NoContent();
    }

    // ───────────── regras ─────────────

    /// <summary>"agendada" que ficou para trás (passou da janela sem ninguém entrar) vira "nao_realizada".</summary>
    public static string Situacao(Reuniao r, DateTime agora) =>
        r.Status == "agendada" && r.AgendadaPara.AddMinutes(r.DuracaoMin + 60) < agora ? "nao_realizada" : r.Status;

    private static string? Validar(string? quando, int duracaoMin, string? observacao, out DateTime inicioUtc)
    {
        inicioUtc = default;
        if (!DateTimeOffset.TryParse(quando, CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal, out var q))
            return "Data e hora inválidas.";
        inicioUtc = DateTime.SpecifyKind(q.UtcDateTime, DateTimeKind.Unspecified);
        var agora = Relogio.Agora;
        if (inicioUtc < agora.AddMinutes(-1)) return "Escolha um horário que ainda não passou.";
        if (inicioUtc > agora.AddDays(MaxAntecedenciaDias)) return "Marque com no máximo 6 meses de antecedência.";
        if (duracaoMin is < 10 or > 120) return "A duração vai de 10 a 120 minutos.";
        if (observacao is { Length: > 300 }) return "O recado aceita até 300 caracteres.";
        return null;
    }

    /// <summary>Outra reunião marcada do mesmo nutricionista que se sobreponha. Devolve o horário dela, ou null.</summary>
    private async Task<string?> Conflito(DateTime inicio, int duracaoMin, Guid? ignorar)
    {
        var fim = inicio.AddMinutes(duracaoMin);
        var proximas = await banco.Reunioes.AsNoTracking()
            .Where(r => r.NutricionistaId == UsuarioId && r.Status == "agendada" && r.Id != ignorar
                        && r.AgendadaPara > inicio.AddHours(-3) && r.AgendadaPara < fim.AddHours(1))
            .ToListAsync();
        var c = proximas.FirstOrDefault(r => r.AgendadaPara < fim && r.AgendadaPara.AddMinutes(r.DuracaoMin) > inicio);
        return c is null ? null : "sobreposto a outra marcada";
    }

    private static string? Limpar(string? t) => string.IsNullOrWhiteSpace(t) ? null : t.Trim();
    private static DateTime U(DateTime d) => DateTime.SpecifyKind(d, DateTimeKind.Utc);
    private Guid UsuarioId => Guid.Parse(User.FindFirst(AutenticacaoExtensoes.ClaimUsuarioId)!.Value);
}

public sealed class MarcarReuniaoRequest
{
    public Guid VinculoId { get; set; }
    /// <summary>Data e hora em ISO 8601 (o app manda em UTC, com "Z").</summary>
    public string? Quando { get; set; }
    public int DuracaoMin { get; set; } = 30;
    public string? Observacao { get; set; }
}

public sealed class EncerrarReuniaoRequest
{
    public int DuracaoSeg { get; set; }
    public string? Resumo { get; set; }
}

public sealed class AparelhoRequest
{
    public string? Token { get; set; }
    public string? Plataforma { get; set; }
}
