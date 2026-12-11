using GeladeiraVirtual.Api.Autenticacao;
using GeladeiraVirtual.Api.Dados;
using GeladeiraVirtual.Api.Dados.Entidades;
using GeladeiraVirtual.Api.Midia;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace GeladeiraVirtual.Api.Controllers;

/// <summary>O que o próprio nutricionista edita na sua página: descrição, foto de perfil e feed (até 10 publicações).</summary>
[ApiController]
[Route("nutritionist/me")]
[Authorize]
public sealed class PerfilNutriController(GeladeiraContext banco, ServicoMidia midia) : ControllerBase
{
    private const int MaxPosts = 10;
    private const int MaxVideoSeg = 30;

    /// <summary>Pede a URL para enviar uma foto ou vídeo direto ao armazenamento. Devolve também a chave a informar depois.</summary>
    [HttpPost("media-url")]
    public async Task<IActionResult> UrlDeEnvio([FromBody] PedidoMidia req)
    {
        if (!await EhNutricionista()) return Forbid();
        if (!midia.Ativo) return StatusCode(503, new { error = "O envio de fotos e vídeos ainda não está configurado no servidor." });
        if (req.ContentType is null || !ServicoMidia.TiposAceitos.TryGetValue(req.ContentType, out var tipo))
            return BadRequest(new { error = "Formato não aceito. Use JPG, PNG, WebP, MP4 ou MOV." });
        if (req.Finalidade == "foto-perfil" && tipo.Tipo != "foto") return BadRequest(new { error = "A foto de perfil precisa ser uma imagem." });

        var chave = $"nutri/{UsuarioId}/{(req.Finalidade == "foto-perfil" ? "perfil" : "feed")}/{Guid.NewGuid():N}.{tipo.Ext}";
        return Ok(new { chave, urlEnvio = midia.UrlDeEnvio(chave, req.ContentType), contentType = req.ContentType });
    }

    /// <summary>Descrição e/ou foto. Para trocar a foto, envie a chave obtida em media-url depois de subir o arquivo.</summary>
    [HttpPut("profile")]
    public async Task<IActionResult> Atualizar([FromBody] AtualizarPerfilNutriRequest req)
    {
        var n = await banco.Nutricionistas.SingleOrDefaultAsync(x => x.UsuarioId == UsuarioId);
        if (n is null) return Forbid();

        if (req.Descricao is not null)
        {
            var d = req.Descricao.Trim();
            if (d.Length > 1000) return BadRequest(new { error = "A descrição aceita até 1000 caracteres." });
            n.Descricao = d.Length == 0 ? null : d;
        }

        if (req.RemoverFoto == true)
        {
            await midia.Apagar(n.FotoChave);
            n.FotoUrl = null; n.FotoChave = null;
        }
        else if (!string.IsNullOrEmpty(req.FotoChave))
        {
            var erro = await ValidarArquivo(req.FotoChave, "foto");
            if (erro is not null) return BadRequest(new { error = erro });
            if (n.FotoChave != req.FotoChave) await midia.Apagar(n.FotoChave);
            n.FotoChave = req.FotoChave;
            n.FotoUrl = midia.UrlPublicaDe(req.FotoChave); // só informativo: a leitura monta o endereço pela chave
        }
        await banco.SaveChangesAsync();
        return Ok(new { fotoUrl = midia.UrlPublicaDe(n.FotoChave), descricao = n.Descricao });
    }

    /// <summary>Publica no feed. Limite de 10; vídeo de no máximo 30 segundos.</summary>
    [HttpPost("posts")]
    public async Task<IActionResult> Publicar([FromBody] PublicarRequest req)
    {
        if (!await EhNutricionista()) return Forbid();
        if (req.Tipo is not ("foto" or "video")) return BadRequest(new { error = "Tipo inválido." });
        if (req.Legenda is { Length: > 300 }) return BadRequest(new { error = "A legenda aceita até 300 caracteres." });
        if (req.Tipo == "video" && (req.DuracaoSeg is null or <= 0 or > MaxVideoSeg))
            return BadRequest(new { error = $"O vídeo pode ter no máximo {MaxVideoSeg} segundos." });
        if (await banco.PostsNutri.CountAsync(p => p.NutricionistaId == UsuarioId) >= MaxPosts)
            return BadRequest(new { error = $"Você já tem {MaxPosts} publicações. Apague uma para postar outra." });

        var erro = await ValidarArquivo(req.Chave, req.Tipo);
        if (erro is not null) return BadRequest(new { error = erro });

        var post = new PostNutri
        {
            NutricionistaId = UsuarioId,
            Tipo = req.Tipo,
            Chave = req.Chave!,
            Url = midia.UrlPublicaDe(req.Chave!)!, // só informativo: a leitura monta o endereço pela chave
            Legenda = string.IsNullOrWhiteSpace(req.Legenda) ? null : req.Legenda.Trim(),
            DuracaoSeg = req.Tipo == "video" ? req.DuracaoSeg : null,
            CriadoEm = Relogio.Agora,
        };
        banco.PostsNutri.Add(post);
        await banco.SaveChangesAsync();
        return StatusCode(StatusCodes.Status201Created, new { id = post.Id, tipo = post.Tipo, url = midia.UrlPublicaDe(post.Chave), legenda = post.Legenda, duracaoSeg = post.DuracaoSeg, criadoEm = post.CriadoEm });
    }

    [HttpDelete("posts/{id:guid}")]
    public async Task<IActionResult> Apagar(Guid id)
    {
        var post = await banco.PostsNutri.SingleOrDefaultAsync(p => p.Id == id && p.NutricionistaId == UsuarioId);
        if (post is null) return NotFound(new { error = "Publicação não encontrada." });
        banco.PostsNutri.Remove(post);
        await banco.SaveChangesAsync();
        await midia.Apagar(post.Chave);
        return NoContent();
    }

    /// <summary>A chave precisa ser da própria pessoa, existir no bucket, ter o tipo e o tamanho certos.</summary>
    private async Task<string?> ValidarArquivo(string? chave, string tipoEsperado)
    {
        if (!midia.Ativo) return "O envio de fotos e vídeos ainda não está configurado no servidor.";
        if (string.IsNullOrEmpty(chave) || !chave.StartsWith($"nutri/{UsuarioId}/") || chave.Contains(".."))
            return "Arquivo inválido.";
        var info = await midia.Conferir(chave);
        if (info is null) return "O arquivo não foi encontrado. Envie de novo.";
        var (tamanho, tipo) = info.Value;
        if (tipo is null || !ServicoMidia.TiposAceitos.TryGetValue(tipo, out var def) || def.Tipo != tipoEsperado)
            return "Tipo de arquivo incompatível.";
        var max = tipoEsperado == "video" ? ServicoMidia.TamanhoMaxVideo : ServicoMidia.TamanhoMaxFoto;
        if (tamanho > max)
        {
            await midia.Apagar(chave);
            return $"Arquivo grande demais (máximo {max / 1024 / 1024} MB).";
        }
        return null;
    }

    private Task<bool> EhNutricionista() => banco.Usuarios.AnyAsync(u => u.Id == UsuarioId && u.Papel == "nutricionista");
    private Guid UsuarioId => Guid.Parse(User.FindFirst(AutenticacaoExtensoes.ClaimUsuarioId)!.Value);
}

public sealed class PedidoMidia
{
    public string? ContentType { get; set; }
    /// <summary>"foto-perfil" ou "feed".</summary>
    public string? Finalidade { get; set; }
}

public sealed class AtualizarPerfilNutriRequest
{
    public string? Descricao { get; set; }
    public string? FotoChave { get; set; }
    public bool? RemoverFoto { get; set; }
}

public sealed class PublicarRequest
{
    public string? Tipo { get; set; }
    public string? Chave { get; set; }
    public string? Legenda { get; set; }
    public int? DuracaoSeg { get; set; }
}
