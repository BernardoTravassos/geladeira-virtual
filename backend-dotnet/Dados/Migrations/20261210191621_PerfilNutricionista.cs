using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GeladeiraVirtual.Api.Dados.Migrations
{
    /// <inheritdoc />
    public partial class PerfilNutricionista : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "descricao",
                table: "nutricionistas",
                type: "character varying(1000)",
                maxLength: 1000,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "foto_chave",
                table: "nutricionistas",
                type: "character varying(300)",
                maxLength: 300,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "foto_url",
                table: "nutricionistas",
                type: "character varying(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.CreateTable(
                name: "avaliacoes_nutri",
                columns: table => new
                {
                    nutricionista_id = table.Column<Guid>(type: "uuid", nullable: false),
                    paciente_id = table.Column<Guid>(type: "uuid", nullable: false),
                    nota = table.Column<short>(type: "smallint", nullable: false),
                    comentario = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    criado_em = table.Column<DateTime>(type: "timestamp without time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_avaliacoes_nutri", x => new { x.nutricionista_id, x.paciente_id });
                    table.CheckConstraint("avaliacoes_nutri_nota_check", "nota between 1 and 5");
                    table.ForeignKey(
                        name: "FK_avaliacoes_nutri_usuarios_nutricionista_id",
                        column: x => x.nutricionista_id,
                        principalTable: "usuarios",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_avaliacoes_nutri_usuarios_paciente_id",
                        column: x => x.paciente_id,
                        principalTable: "usuarios",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "posts_nutri",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false, defaultValueSql: "gen_random_uuid()"),
                    nutricionista_id = table.Column<Guid>(type: "uuid", nullable: false),
                    tipo = table.Column<string>(type: "character varying(8)", maxLength: 8, nullable: false),
                    chave = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: false),
                    url = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                    legenda = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    duracao_seg = table.Column<int>(type: "integer", nullable: true),
                    criado_em = table.Column<DateTime>(type: "timestamp without time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_posts_nutri", x => x.id);
                    table.ForeignKey(
                        name: "FK_posts_nutri_usuarios_nutricionista_id",
                        column: x => x.nutricionista_id,
                        principalTable: "usuarios",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_avaliacoes_nutri_paciente_id",
                table: "avaliacoes_nutri",
                column: "paciente_id");

            migrationBuilder.CreateIndex(
                name: "ix_posts_nutri_nutricionista_id",
                table: "posts_nutri",
                column: "nutricionista_id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "avaliacoes_nutri");

            migrationBuilder.DropTable(
                name: "posts_nutri");

            migrationBuilder.DropColumn(
                name: "descricao",
                table: "nutricionistas");

            migrationBuilder.DropColumn(
                name: "foto_chave",
                table: "nutricionistas");

            migrationBuilder.DropColumn(
                name: "foto_url",
                table: "nutricionistas");
        }
    }
}
