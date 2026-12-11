namespace GeladeiraVirtual.Api.Dados.Entidades;

/// <summary>
/// Um marco de sequência que a pessoa já resgatou (7, 30, 90 ou 365 dias).
/// O progresso em si não é guardado: é calculado dos registros de refeição.
/// </summary>
public class RecompensaResgatada
{
    public Guid UsuarioId { get; set; }

    /// <summary>Dias de sequência do marco.</summary>
    public int Marco { get; set; }

    public DateTime ResgatadoEm { get; set; }

    public virtual Usuario Usuario { get; set; } = null!;
}
