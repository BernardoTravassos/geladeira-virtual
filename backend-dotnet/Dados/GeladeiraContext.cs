using System;
using System.Collections.Generic;
using GeladeiraVirtual.Api.Dados.Entidades;
using Microsoft.EntityFrameworkCore;

namespace GeladeiraVirtual.Api.Dados;

public partial class GeladeiraContext : DbContext
{
    public GeladeiraContext(DbContextOptions<GeladeiraContext> options)
        : base(options)
    {
    }

    public virtual DbSet<Assinatura> Assinaturas { get; set; }

    public virtual DbSet<Consulta> Consultas { get; set; }

    public virtual DbSet<CodigoRecuperacao> CodigosRecuperacao { get; set; }

    public virtual DbSet<Perfil> Perfis { get; set; }

    public virtual DbSet<Usuario> Usuarios { get; set; }

    public virtual DbSet<RegistroDia> RegistrosDia { get; set; }

    public virtual DbSet<Alimento> Alimentos { get; set; }

    public virtual DbSet<AlimentoMicro> AlimentoMicros { get; set; }

    public virtual DbSet<Micronutriente> Micronutrientes { get; set; }

    public virtual DbSet<Nutricionista> Nutricionistas { get; set; }

    public virtual DbSet<Vinculo> Vinculos { get; set; }

    public virtual DbSet<PlanoPaciente> Planos { get; set; }

    public virtual DbSet<RecompensaResgatada> Recompensas { get; set; }

    public virtual DbSet<AvaliacaoNutri> AvaliacoesNutri { get; set; }

    public virtual DbSet<PostNutri> PostsNutri { get; set; }

    public virtual DbSet<Reuniao> Reunioes { get; set; }

    public virtual DbSet<DispositivoPush> DispositivosPush { get; set; }

    public virtual DbSet<Mensagem> Mensagens { get; set; }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Assinatura>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("assinaturas_pkey");

            entity.ToTable("assinaturas");

            entity.HasIndex(e => e.UsuarioId, "assinaturas_usuario_id_key").IsUnique();

            entity.Property(e => e.Id)
                .HasDefaultValueSql("gen_random_uuid()")
                .HasColumnName("id");
            entity.Property(e => e.AtualizadoEm)
                .HasDefaultValueSql("now()")
                .HasColumnType("timestamp without time zone")
                .HasColumnName("atualizado_em");
            entity.Property(e => e.Plano)
                .HasMaxLength(20)
                .HasDefaultValueSql("'gratuito'::character varying")
                .HasColumnName("plano");
            entity.Property(e => e.UsuarioId).HasColumnName("usuario_id");

            entity.HasOne(d => d.Usuario).WithOne(p => p.Assinatura)
                .HasForeignKey<Assinatura>(d => d.UsuarioId)
                .HasConstraintName("assinaturas_usuario_id_fkey");
        });

        modelBuilder.Entity<Consulta>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("consultas_pkey");

            entity.ToTable("consultas");

            entity.Property(e => e.Id)
                .HasDefaultValueSql("gen_random_uuid()")
                .HasColumnName("id");
            entity.Property(e => e.CriadoEm)
                .HasDefaultValueSql("now()")
                .HasColumnType("timestamp without time zone")
                .HasColumnName("criado_em");
            entity.Property(e => e.RespostaIa)
                .HasColumnType("jsonb")
                .HasColumnName("resposta_ia");
            entity.Property(e => e.UsuarioId).HasColumnName("usuario_id");

            entity.HasOne(d => d.Usuario).WithMany(p => p.Consultas)
                .HasForeignKey(d => d.UsuarioId)
                .HasConstraintName("consultas_usuario_id_fkey");
        });

        modelBuilder.Entity<Perfil>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("perfis_pkey");

            entity.ToTable("perfis");

            entity.HasIndex(e => e.UsuarioId, "perfis_usuario_id_unique").IsUnique();

            entity.Property(e => e.Id)
                .HasDefaultValueSql("gen_random_uuid()")
                .HasColumnName("id");
            entity.Property(e => e.AlturaCm).HasColumnName("altura_cm");
            entity.Property(e => e.AtualizadoEm)
                .HasDefaultValueSql("now()")
                .HasColumnType("timestamp without time zone")
                .HasColumnName("atualizado_em");
            entity.Property(e => e.Idade).HasColumnName("idade");
            entity.Property(e => e.Intolerancias).HasColumnName("intolerancias");
            entity.Property(e => e.Nome)
                .HasMaxLength(255)
                .HasColumnName("nome");
            entity.Property(e => e.NivelAtividade)
                .HasMaxLength(20)
                .HasColumnName("nivel_atividade");
            entity.Property(e => e.Objetivo)
                .HasMaxLength(50)
                .HasColumnName("objetivo");
            entity.Property(e => e.PesoKg)
                .HasPrecision(5, 1)
                .HasColumnName("peso_kg");
            entity.Property(e => e.PraticaExercicio).HasColumnName("pratica_exercicio");
            entity.Property(e => e.PreferenciaPreparo)
                .HasMaxLength(30)
                .HasColumnName("preferencia_preparo");
            entity.Property(e => e.Sexo)
                .HasMaxLength(30)
                .HasColumnName("sexo");
            entity.Property(e => e.TempoDisponivel)
                .HasMaxLength(30)
                .HasColumnName("tempo_disponivel");
            entity.Property(e => e.UsuarioId).HasColumnName("usuario_id");
            entity.Property(e => e.Vegano).HasColumnName("vegano");
            entity.Property(e => e.Gestacao).HasMaxLength(20).HasColumnName("gestacao");
            entity.Property(e => e.GorduraPct).HasPrecision(4, 1).HasColumnName("gordura_pct");
            entity.Property(e => e.PesoMetaKg).HasPrecision(5, 1).HasColumnName("peso_meta_kg");
            entity.Property(e => e.Ritmo).HasMaxLength(20).HasColumnName("ritmo");
            entity.Property(e => e.RotinaDiaria).HasMaxLength(20).HasColumnName("rotina_diaria");
            entity.Property(e => e.DiasTreino).HasColumnName("dias_treino");
            entity.Property(e => e.MinutosTreino).HasColumnName("minutos_treino");
            entity.Property(e => e.IntensidadeTreino).HasMaxLength(20).HasColumnName("intensidade_treino");
            entity.Property(e => e.CondicoesSaude).HasMaxLength(200).HasColumnName("condicoes_saude");

            entity.HasOne(d => d.Usuario).WithOne(p => p.Perfil)
                .HasForeignKey<Perfil>(d => d.UsuarioId)
                .HasConstraintName("perfis_usuario_id_fkey");
        });

        modelBuilder.Entity<Usuario>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("usuarios_pkey");

            entity.ToTable("usuarios");

            entity.HasIndex(e => e.Email, "usuarios_email_key").IsUnique();

            entity.Property(e => e.Id)
                .HasDefaultValueSql("gen_random_uuid()")
                .HasColumnName("id");
            entity.Property(e => e.CriadoEm)
                .HasDefaultValueSql("now()")
                .HasColumnType("timestamp without time zone")
                .HasColumnName("criado_em");
            entity.Property(e => e.Email)
                .HasMaxLength(255)
                .HasColumnName("email");
            entity.Property(e => e.SenhaHash)
                .HasMaxLength(255)
                .HasColumnName("senha_hash");
            entity.Property(e => e.TokenVersao)
                .HasDefaultValue(1)
                .HasColumnName("token_versao");
            entity.Property(e => e.Papel)
                .HasMaxLength(20)
                .HasDefaultValue("paciente")
                .HasColumnName("papel");
        });

        modelBuilder.Entity<CodigoRecuperacao>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("codigos_recuperacao_pkey");

            entity.ToTable("codigos_recuperacao");

            // Busca sempre por usuário, para achar o código mais recente dele.
            entity.HasIndex(e => e.UsuarioId, "ix_codigos_recuperacao_usuario_id");

            entity.Property(e => e.Id)
                .HasDefaultValueSql("gen_random_uuid()")
                .HasColumnName("id");
            entity.Property(e => e.UsuarioId).HasColumnName("usuario_id");
            entity.Property(e => e.CodigoHash)
                .HasMaxLength(255)
                .HasColumnName("codigo_hash");
            entity.Property(e => e.ExpiraEm)
                .HasColumnType("timestamp without time zone")
                .HasColumnName("expira_em");
            entity.Property(e => e.UsadoEm)
                .HasColumnType("timestamp without time zone")
                .HasColumnName("usado_em");
            entity.Property(e => e.Tentativas)
                .HasDefaultValue(0)
                .HasColumnName("tentativas");
            entity.Property(e => e.CriadoEm)
                .HasDefaultValueSql("now()")
                .HasColumnType("timestamp without time zone")
                .HasColumnName("criado_em");

            entity.HasOne(d => d.Usuario).WithMany(p => p.CodigosRecuperacao)
                .HasForeignKey(d => d.UsuarioId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("codigos_recuperacao_usuario_id_fkey");
        });

        modelBuilder.Entity<RegistroDia>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("registros_dia_pkey");

            entity.ToTable("registros_dia");

            // Um registro por usuário, tipo e dia: gravar de novo substitui.
            entity.HasIndex(e => new { e.UsuarioId, e.Tipo, e.Data }, "registros_dia_usuario_tipo_data_key").IsUnique();

            entity.Property(e => e.Id)
                .HasDefaultValueSql("gen_random_uuid()")
                .HasColumnName("id");
            entity.Property(e => e.UsuarioId).HasColumnName("usuario_id");
            entity.Property(e => e.Tipo)
                .HasMaxLength(20)
                .HasColumnName("tipo");
            entity.Property(e => e.Data).HasColumnName("data");
            entity.Property(e => e.Conteudo).HasColumnName("conteudo");
            entity.Property(e => e.AtualizadoEm)
                .HasDefaultValueSql("now()")
                .HasColumnType("timestamp without time zone")
                .HasColumnName("atualizado_em");

            entity.HasOne(d => d.Usuario).WithMany()
                .HasForeignKey(d => d.UsuarioId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("registros_dia_usuario_id_fkey");
        });

        modelBuilder.Entity<RecompensaResgatada>(entity =>
        {
            entity.ToTable("recompensas_resgatadas");
            entity.HasKey(e => new { e.UsuarioId, e.Marco }).HasName("recompensas_resgatadas_pkey");
            entity.Property(e => e.UsuarioId).HasColumnName("usuario_id");
            entity.Property(e => e.Marco).HasColumnName("marco");
            entity.Property(e => e.ResgatadoEm)
                .HasDefaultValueSql("now()")
                .HasColumnType("timestamp without time zone")
                .HasColumnName("resgatado_em");

            entity.HasOne(d => d.Usuario).WithMany()
                .HasForeignKey(d => d.UsuarioId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("recompensas_resgatadas_usuario_id_fkey");
        });

        modelBuilder.Entity<Micronutriente>(e =>
        {
            e.ToTable("micronutrientes");
            e.HasKey(x => x.Chave);
            e.Property(x => x.Chave).HasColumnName("chave").HasMaxLength(20);
            e.Property(x => x.Rotulo).HasColumnName("rotulo").HasMaxLength(50);
            e.Property(x => x.Unidade).HasColumnName("unidade").HasMaxLength(10);
            e.Property(x => x.ValorDiario).HasColumnName("valor_diario").HasPrecision(10, 2);
            e.Property(x => x.Tipo).HasColumnName("tipo").HasMaxLength(10);
        });

        modelBuilder.Entity<Alimento>(e =>
        {
            e.ToTable("alimentos");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id").HasMaxLength(80);
            e.Property(x => x.Nome).HasColumnName("nome").HasMaxLength(120);
            e.Property(x => x.NomeBusca).HasColumnName("nome_busca").HasMaxLength(120);
            e.Property(x => x.Categoria).HasColumnName("categoria").HasMaxLength(20);
            e.Property(x => x.PorcaoPadrao).HasColumnName("porcao_padrao");
            e.Property(x => x.Kcal).HasColumnName("kcal").HasPrecision(7, 2);
            e.Property(x => x.Proteina).HasColumnName("proteina").HasPrecision(7, 2);
            e.Property(x => x.Carbo).HasColumnName("carbo").HasPrecision(7, 2);
            e.Property(x => x.Gordura).HasColumnName("gordura").HasPrecision(7, 2);
            e.Property(x => x.Medida).HasColumnName("medida").HasMaxLength(120);
            e.Property(x => x.Emoji).HasColumnName("emoji").HasMaxLength(16);
            e.Property(x => x.Fonte).HasColumnName("fonte").HasMaxLength(10).HasDefaultValue("catalogo");
            e.Property(x => x.CodigoBarras).HasColumnName("codigo_barras").HasMaxLength(20);
            e.Property(x => x.UsuarioId).HasColumnName("usuario_id");
            e.Property(x => x.CriadoEm).HasColumnName("criado_em").HasColumnType("timestamp without time zone").HasDefaultValueSql("now()");
            e.HasIndex(x => x.CodigoBarras).HasDatabaseName("ix_alimentos_codigo_barras");
            e.HasIndex(x => x.NomeBusca).HasDatabaseName("ix_alimentos_nome_busca");
            e.HasIndex(x => x.UsuarioId).HasDatabaseName("ix_alimentos_usuario_id");
            e.HasOne<Usuario>().WithMany().HasForeignKey(x => x.UsuarioId).OnDelete(DeleteBehavior.Cascade).HasConstraintName("alimentos_usuario_id_fkey");
        });

        modelBuilder.Entity<AlimentoMicro>(e =>
        {
            e.ToTable("alimento_micros");
            e.HasKey(x => new { x.AlimentoId, x.Chave });
            e.Property(x => x.AlimentoId).HasColumnName("alimento_id").HasMaxLength(80);
            e.Property(x => x.Chave).HasColumnName("chave").HasMaxLength(20);
            e.Property(x => x.Valor).HasColumnName("valor").HasPrecision(10, 3);
            e.HasOne(x => x.Alimento).WithMany(a => a.Micros).HasForeignKey(x => x.AlimentoId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.Micronutriente).WithMany().HasForeignKey(x => x.Chave).OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<Nutricionista>(e =>
        {
            e.ToTable("nutricionistas");
            e.HasKey(x => x.UsuarioId);
            e.Property(x => x.UsuarioId).HasColumnName("usuario_id");
            e.Property(x => x.Nome).HasColumnName("nome").HasMaxLength(255);
            e.Property(x => x.Crn).HasColumnName("crn").HasMaxLength(30);
            e.Property(x => x.CriadoEm).HasColumnName("criado_em").HasColumnType("timestamp without time zone").HasDefaultValueSql("now()");
            e.Property(x => x.Descricao).HasColumnName("descricao").HasMaxLength(1000);
            e.Property(x => x.FotoUrl).HasColumnName("foto_url").HasMaxLength(500);
            e.Property(x => x.FotoChave).HasColumnName("foto_chave").HasMaxLength(300);
            e.HasOne(x => x.Usuario).WithOne().HasForeignKey<Nutricionista>(x => x.UsuarioId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<Vinculo>(e =>
        {
            e.ToTable("vinculos");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id").HasDefaultValueSql("gen_random_uuid()");
            e.Property(x => x.NutricionistaId).HasColumnName("nutricionista_id");
            e.Property(x => x.PacienteId).HasColumnName("paciente_id");
            e.Property(x => x.Codigo).HasColumnName("codigo").HasMaxLength(12);
            e.Property(x => x.Status).HasColumnName("status").HasMaxLength(12);
            e.Property(x => x.CriadoEm).HasColumnName("criado_em").HasColumnType("timestamp without time zone").HasDefaultValueSql("now()");
            e.Property(x => x.AceitoEm).HasColumnName("aceito_em").HasColumnType("timestamp without time zone");
            e.HasIndex(x => x.Codigo).IsUnique().HasDatabaseName("vinculos_codigo_key");
            e.HasIndex(x => x.NutricionistaId).HasDatabaseName("ix_vinculos_nutricionista_id");
            e.HasIndex(x => x.PacienteId).HasDatabaseName("ix_vinculos_paciente_id");
            e.HasOne(x => x.Nutricionista).WithMany().HasForeignKey(x => x.NutricionistaId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.Paciente).WithMany().HasForeignKey(x => x.PacienteId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<PlanoPaciente>(e =>
        {
            e.ToTable("planos_paciente");
            e.HasKey(x => x.PacienteId);
            e.Property(x => x.PacienteId).HasColumnName("paciente_id");
            e.Property(x => x.NutricionistaId).HasColumnName("nutricionista_id");
            e.Property(x => x.Conteudo).HasColumnName("conteudo");
            e.Property(x => x.AtualizadoEm).HasColumnName("atualizado_em").HasColumnType("timestamp without time zone").HasDefaultValueSql("now()");
            e.HasOne(x => x.Paciente).WithMany().HasForeignKey(x => x.PacienteId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<AvaliacaoNutri>(e =>
        {
            e.ToTable("avaliacoes_nutri");
            e.HasKey(x => new { x.NutricionistaId, x.PacienteId });
            e.Property(x => x.NutricionistaId).HasColumnName("nutricionista_id");
            e.Property(x => x.PacienteId).HasColumnName("paciente_id");
            e.Property(x => x.Nota).HasColumnName("nota");
            e.Property(x => x.Comentario).HasColumnName("comentario").HasMaxLength(500);
            e.Property(x => x.CriadoEm).HasColumnName("criado_em").HasColumnType("timestamp without time zone").HasDefaultValueSql("now()");
            e.ToTable(t => t.HasCheckConstraint("avaliacoes_nutri_nota_check", "nota between 1 and 5"));
            e.HasOne(x => x.Nutricionista).WithMany().HasForeignKey(x => x.NutricionistaId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.Paciente).WithMany().HasForeignKey(x => x.PacienteId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<PostNutri>(e =>
        {
            e.ToTable("posts_nutri");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id").HasDefaultValueSql("gen_random_uuid()");
            e.Property(x => x.NutricionistaId).HasColumnName("nutricionista_id");
            e.Property(x => x.Tipo).HasColumnName("tipo").HasMaxLength(8);
            e.Property(x => x.Chave).HasColumnName("chave").HasMaxLength(300);
            e.Property(x => x.Url).HasColumnName("url").HasMaxLength(500);
            e.Property(x => x.Legenda).HasColumnName("legenda").HasMaxLength(300);
            e.Property(x => x.DuracaoSeg).HasColumnName("duracao_seg");
            e.Property(x => x.CriadoEm).HasColumnName("criado_em").HasColumnType("timestamp without time zone").HasDefaultValueSql("now()");
            e.HasIndex(x => x.NutricionistaId).HasDatabaseName("ix_posts_nutri_nutricionista_id");
            e.HasOne(x => x.Nutricionista).WithMany().HasForeignKey(x => x.NutricionistaId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<Reuniao>(e =>
        {
            e.ToTable("reunioes");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id").HasDefaultValueSql("gen_random_uuid()");
            e.Property(x => x.VinculoId).HasColumnName("vinculo_id");
            e.Property(x => x.NutricionistaId).HasColumnName("nutricionista_id");
            e.Property(x => x.PacienteId).HasColumnName("paciente_id");
            e.Property(x => x.AgendadaPara).HasColumnName("agendada_para").HasColumnType("timestamp without time zone");
            e.Property(x => x.DuracaoMin).HasColumnName("duracao_min");
            e.Property(x => x.Status).HasColumnName("status").HasMaxLength(14);
            e.Property(x => x.Observacao).HasColumnName("observacao").HasMaxLength(300);
            e.Property(x => x.Avulsa).HasColumnName("avulsa");
            e.Property(x => x.CanceladaPor).HasColumnName("cancelada_por");
            e.Property(x => x.CriadoEm).HasColumnName("criado_em").HasColumnType("timestamp without time zone").HasDefaultValueSql("now()");
            e.Property(x => x.IniciadaEm).HasColumnName("iniciada_em").HasColumnType("timestamp without time zone");
            e.Property(x => x.EncerradaEm).HasColumnName("encerrada_em").HasColumnType("timestamp without time zone");
            e.Property(x => x.DuracaoSeg).HasColumnName("duracao_seg");
            e.Property(x => x.NutriEntrouEm).HasColumnName("nutri_entrou_em").HasColumnType("timestamp without time zone");
            e.Property(x => x.PacienteEntrouEm).HasColumnName("paciente_entrou_em").HasColumnType("timestamp without time zone");
            e.Property(x => x.Resumo).HasColumnName("resumo");
            e.HasIndex(x => new { x.NutricionistaId, x.AgendadaPara }).HasDatabaseName("ix_reunioes_nutricionista_data");
            e.HasIndex(x => new { x.PacienteId, x.AgendadaPara }).HasDatabaseName("ix_reunioes_paciente_data");
            e.HasIndex(x => x.VinculoId).HasDatabaseName("ix_reunioes_vinculo_id");
            e.HasOne(x => x.Vinculo).WithMany().HasForeignKey(x => x.VinculoId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<DispositivoPush>(e =>
        {
            e.ToTable("dispositivos_push");
            e.HasKey(x => x.Token);
            e.Property(x => x.Token).HasColumnName("token").HasMaxLength(200);
            e.Property(x => x.UsuarioId).HasColumnName("usuario_id");
            e.Property(x => x.Plataforma).HasColumnName("plataforma").HasMaxLength(12);
            e.Property(x => x.AtualizadoEm).HasColumnName("atualizado_em").HasColumnType("timestamp without time zone").HasDefaultValueSql("now()");
            e.HasIndex(x => x.UsuarioId).HasDatabaseName("ix_dispositivos_push_usuario_id");
            e.HasOne(x => x.Usuario).WithMany().HasForeignKey(x => x.UsuarioId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<Mensagem>(e =>
        {
            e.ToTable("mensagens");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id").ValueGeneratedNever();
            e.Property(x => x.VinculoId).HasColumnName("vinculo_id");
            e.Property(x => x.AutorId).HasColumnName("autor_id");
            e.Property(x => x.Texto).HasColumnName("texto").HasMaxLength(1000);
            e.Property(x => x.CriadoEm).HasColumnName("criado_em").HasColumnType("timestamp without time zone").HasDefaultValueSql("now()");
            e.Property(x => x.LidaEm).HasColumnName("lida_em").HasColumnType("timestamp without time zone");
            e.HasIndex(x => new { x.VinculoId, x.CriadoEm }).HasDatabaseName("ix_mensagens_vinculo_data");
            e.HasOne(x => x.Vinculo).WithMany().HasForeignKey(x => x.VinculoId).OnDelete(DeleteBehavior.Cascade);
        });

        OnModelCreatingPartial(modelBuilder);
    }

    partial void OnModelCreatingPartial(ModelBuilder modelBuilder);
}
