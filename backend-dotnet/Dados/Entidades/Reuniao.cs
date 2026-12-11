namespace GeladeiraVirtual.Api.Dados.Entidades;

/// <summary>
/// Uma reunião por vídeo entre nutricionista e paciente: marcada com antecedência ou "avulsa" (quem
/// entrou na sala sem estar marcado). Guarda o histórico: quando começou, quanto durou e o resumo.
/// </summary>
public class Reuniao
{
    public Guid Id { get; set; }
    public Guid VinculoId { get; set; }
    public Guid NutricionistaId { get; set; }
    public Guid PacienteId { get; set; }
    /// <summary>Início marcado, em UTC.</summary>
    public DateTime AgendadaPara { get; set; }
    public int DuracaoMin { get; set; } = 30;
    /// <summary>"agendada" | "em_andamento" | "concluida" | "cancelada".</summary>
    public string Status { get; set; } = "agendada";
    public string? Observacao { get; set; }
    /// <summary>Não foi marcada: alguém entrou na sala e o servidor registrou.</summary>
    public bool Avulsa { get; set; }
    public Guid? CanceladaPor { get; set; }
    public DateTime CriadoEm { get; set; }
    public DateTime? IniciadaEm { get; set; }
    public DateTime? EncerradaEm { get; set; }
    public int? DuracaoSeg { get; set; }
    public DateTime? NutriEntrouEm { get; set; }
    public DateTime? PacienteEntrouEm { get; set; }
    /// <summary>Resumo da consulta (JSON do app: notas, meta combinada, assuntos). O mesmo que o paciente recebe.</summary>
    public string? Resumo { get; set; }
    public virtual Vinculo Vinculo { get; set; } = null!;
}

/// <summary>Aparelho de uma pessoa que aceitou notificações (token do Expo Push).</summary>
public class DispositivoPush
{
    public string Token { get; set; } = null!;
    public Guid UsuarioId { get; set; }
    public string? Plataforma { get; set; }
    public DateTime AtualizadoEm { get; set; }
    public virtual Usuario Usuario { get; set; } = null!;
}
