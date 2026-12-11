using GeladeiraVirtual.Api.Autenticacao;
using GeladeiraVirtual.Api.Configuracao;
using GeladeiraVirtual.Api.Dados;
using GeladeiraVirtual.Api.Dados.Entidades;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;
using System.Text;

namespace GeladeiraVirtual.Api.Controllers;

/// <summary>
/// Reunião por vídeo entre nutricionista e paciente (LiveKit).
/// O servidor só entrega o "crachá" (token) de uma sala. Quem pode entrar é
/// decidido aqui: apenas as duas pontas de um vínculo ATIVO, cada uma na sala
/// daquele vínculo. O vídeo em si não passa pela nossa API.
/// </summary>
[ApiController]
[Route("meetings")]
[Authorize]
public sealed class ReuniaoController(GeladeiraContext banco, ConfiguracaoApp configuracao, GeladeiraVirtual.Api.Notificacoes.ServicoPush push) : ControllerBase
{
    private static readonly TimeSpan Validade = TimeSpan.FromHours(2);

    [HttpPost("{vinculoId:guid}/token")]
    public async Task<IActionResult> Token(Guid vinculoId)
    {
        var lk = configuracao.LiveKit;
        if (lk is null) return StatusCode(503, new { error = "A reunião por vídeo ainda não está configurada no servidor." });

        var eu = Guid.Parse(User.FindFirst(AutenticacaoExtensoes.ClaimUsuarioId)!.Value);
        var vinculo = await banco.Vinculos.AsNoTracking()
            .SingleOrDefaultAsync(v => v.Id == vinculoId && v.Status == "ativo" && (v.PacienteId == eu || v.NutricionistaId == eu));
        // Mesma resposta para vínculo inexistente, encerrado ou de outra pessoa.
        if (vinculo is null) return NotFound(new { error = "Reunião não encontrada." });

        var ehNutri = vinculo.NutricionistaId == eu;
        string nome = ehNutri
            ? await banco.Nutricionistas.Where(n => n.UsuarioId == eu).Select(n => n.Nome).FirstOrDefaultAsync() ?? "Nutricionista"
            : await banco.Perfis.Where(p => p.UsuarioId == eu).Select(p => p.Nome).FirstOrDefaultAsync() ?? "Paciente";

        var pacienteId = vinculo.PacienteId;
        var nomeNutri = await banco.Nutricionistas.Where(n => n.UsuarioId == vinculo.NutricionistaId).Select(n => n.Nome).FirstOrDefaultAsync() ?? "Nutricionista";
        var nomePaciente = await banco.Perfis.Where(p => p.UsuarioId == pacienteId).Select(p => p.Nome).FirstOrDefaultAsync() ?? "Paciente";
        var sala = $"vinculo-{vinculo.Id:N}";
        var agora = DateTime.UtcNow;
        var descritor = new SecurityTokenDescriptor
        {
            Issuer = lk.ApiKey,
            Claims = new Dictionary<string, object>
            {
                ["sub"] = eu.ToString(),
                ["name"] = nome,
                ["video"] = new Dictionary<string, object>
                {
                    ["room"] = sala,
                    ["roomJoin"] = true,
                    ["canPublish"] = true,
                    ["canSubscribe"] = true,
                    ["canPublishData"] = true,
                },
            },
            NotBefore = agora.AddSeconds(-10),
            Expires = agora.Add(Validade),
            SigningCredentials = new SigningCredentials(new SymmetricSecurityKey(Encoding.UTF8.GetBytes(lk.ApiSecret)), SecurityAlgorithms.HmacSha256),
        };
        var token = new JsonWebTokenHandler().CreateToken(descritor);
        var reuniaoId = await RegistrarEntrada(vinculo, ehNutri, nome);
        return Ok(new { reuniaoId, url = lk.Url, token, sala, nome, papel = ehNutri ? "nutricionista" : "paciente", pacienteId, nomeNutri, nomePaciente });
    }

    /// <summary>
    /// Anota quem entrou. Se há uma reunião marcada para agora (a partir de 15 min antes) ou já em andamento,
    /// é ela; senão nasce uma "avulsa". Na primeira entrada de cada pessoa, a outra é avisada.
    /// </summary>
    private async Task<Guid> RegistrarEntrada(Vinculo vinculo, bool ehNutri, string nome)
    {
        var agora = Relogio.Agora;
        var candidatas = await banco.Reunioes.Where(r => r.VinculoId == vinculo.Id && (r.Status == "agendada" || r.Status == "em_andamento")).ToListAsync();
        var r = candidatas
            .Where(x => x.Status == "em_andamento" ? x.IniciadaEm > agora.AddHours(-6) : x.AgendadaPara <= agora.AddMinutes(15) && x.AgendadaPara.AddMinutes(x.DuracaoMin + 60) >= agora)
            .OrderBy(x => x.Status == "em_andamento" ? 0 : 1).ThenBy(x => x.AgendadaPara).FirstOrDefault();

        if (r is null)
        {
            r = new Reuniao
            {
                VinculoId = vinculo.Id, NutricionistaId = vinculo.NutricionistaId, PacienteId = vinculo.PacienteId!.Value,
                AgendadaPara = agora, DuracaoMin = 30, Avulsa = true, CriadoEm = agora,
            };
            banco.Reunioes.Add(r);
        }
        r.Status = "em_andamento";
        r.IniciadaEm ??= agora;

        var primeira = ehNutri ? r.NutriEntrouEm is null : r.PacienteEntrouEm is null;
        if (ehNutri) r.NutriEntrouEm ??= agora; else r.PacienteEntrouEm ??= agora;
        await banco.SaveChangesAsync();

        if (primeira)
        {
            var destino = ehNutri ? r.PacienteId : r.NutricionistaId;
            push.Enviar(destino, ehNutri ? "Sua nutricionista entrou" : "Seu paciente entrou",
                $"{nome.Split(' ')[0]} está na sala. Toque para entrar na reunião.", new { tipo = "reuniao-entrou", reuniaoId = r.Id, vinculoId = vinculo.Id });
        }
        return r.Id;
    }
}
