namespace GeladeiraVirtual.Api.Dados.Entidades;

/// <summary>Uma mensagem da conversa entre nutricionista e paciente de um vínculo.</summary>
public class Mensagem
{
    /// <summary>Gerado no aparelho de quem envia: reenviar depois de uma falha de rede não duplica.</summary>
    public Guid Id { get; set; }
    public Guid VinculoId { get; set; }
    public Guid AutorId { get; set; }
    public string Texto { get; set; } = null!;
    public DateTime CriadoEm { get; set; }
    /// <summary>Quando a outra pessoa abriu a conversa.</summary>
    public DateTime? LidaEm { get; set; }
    public virtual Vinculo Vinculo { get; set; } = null!;
}
