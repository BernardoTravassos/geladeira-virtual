using GeladeiraVirtual.Api.Autenticacao;
using GeladeiraVirtual.Api.Dados;
using GeladeiraVirtual.Api.Dados.Entidades;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace GeladeiraVirtual.Api.Controllers;

/// <summary>Lista pública (para quem está logado) de nutricionistas, com perfil completo, feed e avaliações.</summary>
[ApiController]
[Route("nutritionists")]
[Authorize]
public sealed class DiretorioController(GeladeiraContext banco, GeladeiraVirtual.Api.Midia.ServicoMidia midia) : ControllerBase
{
    /// <summary>Todos os nutricionistas, do mais bem avaliado ao menos. Já traz nota, avaliações e atendidos.</summary>
    [HttpGet]
    public async Task<IActionResult> Listar([FromQuery] string? q)
    {
        var busca = q?.Trim();
        var nutris = banco.Nutricionistas.AsNoTracking().AsQueryable();
        if (!string.IsNullOrEmpty(busca))
            nutris = nutris.Where(n => EF.Functions.ILike(n.Nome, $"%{busca}%"));

        var itens = await nutris.Select(n => new
        {
            id = n.UsuarioId,
            nome = n.Nome,
            crn = n.Crn,
            fotoChave = n.FotoChave,
            descricao = n.Descricao,
            avaliacoes = banco.AvaliacoesNutri.Count(a => a.NutricionistaId == n.UsuarioId),
            nota = banco.AvaliacoesNutri.Where(a => a.NutricionistaId == n.UsuarioId).Average(a => (double?)a.Nota),
            atendidos = banco.Vinculos.Where(v => v.NutricionistaId == n.UsuarioId && v.AceitoEm != null).Select(v => v.PacienteId).Distinct().Count(),
        }).ToListAsync();

        return Ok(itens
            .OrderByDescending(i => i.nota ?? 0).ThenByDescending(i => i.avaliacoes).ThenBy(i => i.nome)
            .Select(i => new
            {
                i.id, i.nome, i.crn, fotoUrl = midia.UrlPublicaDe(i.fotoChave),
                descricao = i.descricao is { Length: > 140 } d ? d[..140].TrimEnd() + "…" : i.descricao,
                i.avaliacoes, nota = i.nota is null ? (double?)null : Math.Round(i.nota.Value, 1), i.atendidos,
            }));
    }

    /// <summary>A própria página do nutricionista logado (mesmo formato de GET /nutritionists/{id}).</summary>
    [HttpGet("me")]
    public Task<IActionResult> MeuPerfil() => Obter(UsuarioId);

    /// <summary>Página completa: dados, números, feed e as avaliações mais recentes. Diz também se a pessoa pode avaliar.</summary>
    [HttpGet("{id:guid}")]
    public async Task<IActionResult> Obter(Guid id)
    {
        var n = await banco.Nutricionistas.AsNoTracking().SingleOrDefaultAsync(x => x.UsuarioId == id);
        if (n is null) return NotFound(new { error = "Nutricionista não encontrado." });

        var notas = await banco.AvaliacoesNutri.AsNoTracking().Where(a => a.NutricionistaId == id).Select(a => (int)a.Nota).ToListAsync();
        var atendidos = await banco.Vinculos.AsNoTracking()
            .Where(v => v.NutricionistaId == id && v.AceitoEm != null).Select(v => v.PacienteId).Distinct().CountAsync();
        var posts = await banco.PostsNutri.AsNoTracking().Where(p => p.NutricionistaId == id)
            .OrderByDescending(p => p.CriadoEm)
            .Select(p => new { p.Id, p.Tipo, p.Chave, p.Legenda, p.DuracaoSeg, p.CriadoEm }).ToListAsync();

        var podeAvaliar = id != UsuarioId && await FoiAtendido(id);
        var minha = await banco.AvaliacoesNutri.AsNoTracking()
            .Where(a => a.NutricionistaId == id && a.PacienteId == UsuarioId)
            .Select(a => new { a.Nota, a.Comentario }).SingleOrDefaultAsync();

        return Ok(new
        {
            id, nome = n.Nome, crn = n.Crn, fotoUrl = midia.UrlPublicaDe(n.FotoChave), descricao = n.Descricao,
            nota = notas.Count == 0 ? (double?)null : Math.Round(notas.Average(), 1),
            avaliacoes = notas.Count,
            distribuicao = Enumerable.Range(1, 5).Select(k => new { estrelas = k, qtd = notas.Count(x => x == k) }),
            atendidos,
            posts = posts.Select(p => new { p.Id, p.Tipo, Url = midia.UrlPublicaDe(p.Chave), p.Legenda, p.DuracaoSeg, p.CriadoEm }),
            podeAvaliar, minhaAvaliacao = minha,
            ehMeuPerfil = id == UsuarioId,
        });
    }

    /// <summary>Avaliações com comentário, da mais nova para a mais antiga. O nome do paciente sai abreviado.</summary>
    [HttpGet("{id:guid}/reviews")]
    public async Task<IActionResult> Avaliacoes(Guid id, [FromQuery] int pagina = 0)
    {
        const int Tamanho = 20;
        var linhas = await banco.AvaliacoesNutri.AsNoTracking()
            .Where(a => a.NutricionistaId == id)
            .OrderByDescending(a => a.CriadoEm)
            .Skip(Math.Max(pagina, 0) * Tamanho).Take(Tamanho)
            .Select(a => new { a.Nota, a.Comentario, a.CriadoEm, Nome = a.Paciente.Perfil != null ? a.Paciente.Perfil.Nome : null })
            .ToListAsync();
        return Ok(linhas.Select(a => new { nota = a.Nota, comentario = a.Comentario, criadoEm = a.CriadoEm, autor = Abreviar(a.Nome) }));
    }

    /// <summary>Cria ou troca a avaliação da pessoa. Só vale para quem já foi atendido pelo profissional.</summary>
    [HttpPut("{id:guid}/reviews")]
    public async Task<IActionResult> Avaliar(Guid id, [FromBody] AvaliarRequest req)
    {
        if (id == UsuarioId) return BadRequest(new { error = "Você não pode avaliar a si mesmo." });
        if (req.Nota is < 1 or > 5) return BadRequest(new { error = "A nota vai de 1 a 5." });
        var comentario = req.Comentario?.Trim();
        if (comentario is { Length: > 500 }) return BadRequest(new { error = "O comentário aceita até 500 caracteres." });
        if (!await banco.Nutricionistas.AnyAsync(n => n.UsuarioId == id)) return NotFound(new { error = "Nutricionista não encontrado." });
        if (!await FoiAtendido(id)) return StatusCode(403, new { error = "Só quem já foi atendido por este profissional pode avaliar." });

        var a = await banco.AvaliacoesNutri.SingleOrDefaultAsync(x => x.NutricionistaId == id && x.PacienteId == UsuarioId);
        if (a is null) banco.AvaliacoesNutri.Add(a = new AvaliacaoNutri { NutricionistaId = id, PacienteId = UsuarioId });
        a.Nota = (short)req.Nota;
        a.Comentario = string.IsNullOrEmpty(comentario) ? null : comentario;
        a.CriadoEm = Relogio.Agora;
        await banco.SaveChangesAsync();
        return NoContent();
    }

    [HttpDelete("{id:guid}/reviews")]
    public async Task<IActionResult> RemoverAvaliacao(Guid id)
    {
        var n = await banco.AvaliacoesNutri.Where(a => a.NutricionistaId == id && a.PacienteId == UsuarioId).ExecuteDeleteAsync();
        return n == 0 ? NotFound(new { error = "Avaliação não encontrada." }) : NoContent();
    }

    private Task<bool> FoiAtendido(Guid nutriId) =>
        banco.Vinculos.AnyAsync(v => v.NutricionistaId == nutriId && v.PacienteId == UsuarioId && v.AceitoEm != null);

    /// <summary>"Maria Souza Lima" → "Maria L.". Sem nome, "Paciente".</summary>
    private static string Abreviar(string? nome)
    {
        var partes = (nome ?? "").Split(' ', StringSplitOptions.RemoveEmptyEntries);
        if (partes.Length == 0) return "Paciente";
        return partes.Length == 1 ? partes[0] : $"{partes[0]} {char.ToUpperInvariant(partes[^1][0])}.";
    }

    private Guid UsuarioId => Guid.Parse(User.FindFirst(AutenticacaoExtensoes.ClaimUsuarioId)!.Value);
}

public sealed class AvaliarRequest
{
    public int Nota { get; set; }
    public string? Comentario { get; set; }
}
