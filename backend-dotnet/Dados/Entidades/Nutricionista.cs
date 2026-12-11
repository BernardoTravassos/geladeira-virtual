namespace GeladeiraVirtual.Api.Dados.Entidades;

/// <summary>Dados profissionais de quem tem papel "nutricionista" em usuarios.</summary>
public class Nutricionista
{
    public Guid UsuarioId { get; set; }
    public string Nome { get; set; } = null!;
    public string Crn { get; set; } = null!;
    public DateTime CriadoEm { get; set; }
    /// <summary>Apresentação escrita pelo próprio profissional (até 1000 caracteres).</summary>
    public string? Descricao { get; set; }
    /// <summary>Endereço no momento do envio. NÃO é lido: o endereço de entrega é montado pela chave (ServicoMidia.UrlPublicaDe).</summary>
    public string? FotoUrl { get; set; }
    public string? FotoChave { get; set; }
    public virtual Usuario Usuario { get; set; } = null!;
}

/// <summary>Avaliação de um nutricionista por alguém que já foi atendido por ele. Uma por pessoa.</summary>
public class AvaliacaoNutri
{
    public Guid NutricionistaId { get; set; }
    public Guid PacienteId { get; set; }
    /// <summary>1 a 5.</summary>
    public short Nota { get; set; }
    public string? Comentario { get; set; }
    public DateTime CriadoEm { get; set; }
    public virtual Usuario Nutricionista { get; set; } = null!;
    public virtual Usuario Paciente { get; set; } = null!;
}

/// <summary>Publicação do feed do nutricionista (foto ou vídeo de até 30 s). No máximo 10 por profissional.</summary>
public class PostNutri
{
    public Guid Id { get; set; }
    public Guid NutricionistaId { get; set; }
    /// <summary>"foto" | "video".</summary>
    public string Tipo { get; set; } = "foto";
    public string Chave { get; set; } = null!;
    /// <summary>Endereço no momento do envio. NÃO é lido: o endereço de entrega é montado pela chave.</summary>
    public string Url { get; set; } = null!;
    public string? Legenda { get; set; }
    public int? DuracaoSeg { get; set; }
    public DateTime CriadoEm { get; set; }
    public virtual Usuario Nutricionista { get; set; } = null!;
}

/// <summary>
/// Liga um nutricionista a um paciente. Nasce "pendente", só com o código do
/// convite; quando o paciente informa o código e consente, vira "ativo".
/// </summary>
public class Vinculo
{
    public Guid Id { get; set; }
    public Guid NutricionistaId { get; set; }
    public Guid? PacienteId { get; set; }
    public string Codigo { get; set; } = null!;
    /// <summary>"pendente" | "ativo" | "encerrado".</summary>
    public string Status { get; set; } = "pendente";
    public DateTime CriadoEm { get; set; }
    public DateTime? AceitoEm { get; set; }
    public virtual Usuario Nutricionista { get; set; } = null!;
    public virtual Usuario? Paciente { get; set; }
}

/// <summary>
/// O plano de refeições que o nutricionista prescreve para um paciente: um JSON
/// (refeição → alimentos e gramas) que o servidor guarda sem interpretar.
/// Um plano por paciente; só vale enquanto o vínculo com quem o escreveu estiver ativo.
/// </summary>
public class PlanoPaciente
{
    public Guid PacienteId { get; set; }
    public Guid NutricionistaId { get; set; }
    public string Conteudo { get; set; } = null!;
    public DateTime AtualizadoEm { get; set; }
    public virtual Usuario Paciente { get; set; } = null!;
}
