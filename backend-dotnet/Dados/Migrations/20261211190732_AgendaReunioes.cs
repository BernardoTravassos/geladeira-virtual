using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GeladeiraVirtual.Api.Dados.Migrations
{
    /// <inheritdoc />
    public partial class AgendaReunioes : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "dispositivos_push",
                columns: table => new
                {
                    token = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    usuario_id = table.Column<Guid>(type: "uuid", nullable: false),
                    plataforma = table.Column<string>(type: "character varying(12)", maxLength: 12, nullable: true),
                    atualizado_em = table.Column<DateTime>(type: "timestamp without time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_dispositivos_push", x => x.token);
                    table.ForeignKey(
                        name: "FK_dispositivos_push_usuarios_usuario_id",
                        column: x => x.usuario_id,
                        principalTable: "usuarios",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "reunioes",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false, defaultValueSql: "gen_random_uuid()"),
                    vinculo_id = table.Column<Guid>(type: "uuid", nullable: false),
                    nutricionista_id = table.Column<Guid>(type: "uuid", nullable: false),
                    paciente_id = table.Column<Guid>(type: "uuid", nullable: false),
                    agendada_para = table.Column<DateTime>(type: "timestamp without time zone", nullable: false),
                    duracao_min = table.Column<int>(type: "integer", nullable: false),
                    status = table.Column<string>(type: "character varying(14)", maxLength: 14, nullable: false),
                    observacao = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    avulsa = table.Column<bool>(type: "boolean", nullable: false),
                    cancelada_por = table.Column<Guid>(type: "uuid", nullable: true),
                    criado_em = table.Column<DateTime>(type: "timestamp without time zone", nullable: false, defaultValueSql: "now()"),
                    iniciada_em = table.Column<DateTime>(type: "timestamp without time zone", nullable: true),
                    encerrada_em = table.Column<DateTime>(type: "timestamp without time zone", nullable: true),
                    duracao_seg = table.Column<int>(type: "integer", nullable: true),
                    nutri_entrou_em = table.Column<DateTime>(type: "timestamp without time zone", nullable: true),
                    paciente_entrou_em = table.Column<DateTime>(type: "timestamp without time zone", nullable: true),
                    resumo = table.Column<string>(type: "text", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_reunioes", x => x.id);
                    table.ForeignKey(
                        name: "FK_reunioes_vinculos_vinculo_id",
                        column: x => x.vinculo_id,
                        principalTable: "vinculos",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "ix_dispositivos_push_usuario_id",
                table: "dispositivos_push",
                column: "usuario_id");

            migrationBuilder.CreateIndex(
                name: "ix_reunioes_nutricionista_data",
                table: "reunioes",
                columns: new[] { "nutricionista_id", "agendada_para" });

            migrationBuilder.CreateIndex(
                name: "ix_reunioes_paciente_data",
                table: "reunioes",
                columns: new[] { "paciente_id", "agendada_para" });

            migrationBuilder.CreateIndex(
                name: "ix_reunioes_vinculo_id",
                table: "reunioes",
                column: "vinculo_id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "dispositivos_push");

            migrationBuilder.DropTable(
                name: "reunioes");
        }
    }
}
