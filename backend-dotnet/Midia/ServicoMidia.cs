using System.Security.Cryptography;
using System.Text;
using GeladeiraVirtual.Api.Configuracao;

namespace GeladeiraVirtual.Api.Midia;

/// <summary>
/// Fotos e vídeos no S3/R2. O app envia o arquivo DIRETO ao bucket por uma URL assinada (PUT) e o servidor
/// só guarda o endereço: nada de vídeo passando pela API. Assinatura AWS SigV4 por query string,
/// feita à mão para não depender do SDK inteiro.
/// </summary>
public sealed class ServicoMidia(ConfiguracaoApp config, IHttpClientFactory http)
{
    public bool Ativo => config.Midia is not null;

    public const long TamanhoMaxFoto = 8L * 1024 * 1024;
    public const long TamanhoMaxVideo = 60L * 1024 * 1024;

    public static readonly Dictionary<string, (string Tipo, string Ext)> TiposAceitos = new()
    {
        ["image/jpeg"] = ("foto", "jpg"),
        ["image/png"] = ("foto", "png"),
        ["image/webp"] = ("foto", "webp"),
        ["video/mp4"] = ("video", "mp4"),
        ["video/quicktime"] = ("video", "mov"),
    };

    /// <summary>
    /// Endereço público do arquivo, montado na hora a partir da chave e da S3_PUBLIC_URL de AGORA.
    /// Por isso trocar o domínio (r2.dev → domínio próprio com CDN) não quebra o que já foi publicado.
    /// Nulo se não há chave ou o armazenamento não está configurado.
    /// </summary>
    public string? UrlPublicaDe(string? chave) =>
        string.IsNullOrEmpty(chave) || config.Midia is null ? null : $"{config.Midia.UrlPublica}/{chave}";

    /// <summary>URL para o app fazer PUT do arquivo. Vale 10 minutos e exige o Content-Type informado.</summary>
    public string UrlDeEnvio(string chave, string contentType) => Assinar("PUT", chave, 600, contentType);

    /// <summary>Tamanho e tipo do arquivo que o app enviou, ou null se ele não existe.</summary>
    public async Task<(long Tamanho, string? Tipo)?> Conferir(string chave)
    {
        using var req = new HttpRequestMessage(HttpMethod.Head, Assinar("HEAD", chave, 60));
        using var resp = await http.CreateClient().SendAsync(req);
        if (!resp.IsSuccessStatusCode) return null;
        return (resp.Content.Headers.ContentLength ?? 0, resp.Content.Headers.ContentType?.MediaType);
    }

    /// <summary>Apaga o arquivo. Falhar aqui não é grave (sobra um arquivo órfão), então não propaga erro.</summary>
    public async Task Apagar(string? chave)
    {
        if (!Ativo || string.IsNullOrEmpty(chave)) return;
        try
        {
            using var req = new HttpRequestMessage(HttpMethod.Delete, Assinar("DELETE", chave, 60));
            using var _ = await http.CreateClient().SendAsync(req);
        }
        catch (HttpRequestException) { }
    }

    private string Assinar(string metodo, string chave, int validadeSeg, string? contentType = null)
    {
        var m = config.Midia!;
        var agora = DateTime.UtcNow;
        var data = agora.ToString("yyyyMMdd");
        var instante = agora.ToString("yyyyMMdd'T'HHmmss'Z'");
        var escopo = $"{data}/{m.Regiao}/s3/aws4_request";
        var host = new Uri(m.Endpoint).Authority;
        var caminho = "/" + Codificar($"{m.Bucket}/{chave}", mantemBarra: true);

        var cabecalhos = contentType is null ? "host" : "content-type;host";
        var consulta = new SortedDictionary<string, string>(StringComparer.Ordinal)
        {
            ["X-Amz-Algorithm"] = "AWS4-HMAC-SHA256",
            ["X-Amz-Credential"] = $"{m.AccessKey}/{escopo}",
            ["X-Amz-Date"] = instante,
            ["X-Amz-Expires"] = validadeSeg.ToString(),
            ["X-Amz-SignedHeaders"] = cabecalhos,
        };
        var consultaTexto = string.Join("&", consulta.Select(kv => $"{Codificar(kv.Key)}={Codificar(kv.Value)}"));

        var canonico = new StringBuilder()
            .Append(metodo).Append('\n').Append(caminho).Append('\n').Append(consultaTexto).Append('\n');
        if (contentType is not null) canonico.Append("content-type:").Append(contentType).Append('\n');
        canonico.Append("host:").Append(host).Append("\n\n").Append(cabecalhos).Append("\nUNSIGNED-PAYLOAD");

        var paraAssinar = $"AWS4-HMAC-SHA256\n{instante}\n{escopo}\n{Hex(SHA256.HashData(Encoding.UTF8.GetBytes(canonico.ToString())))}";
        var k = Hmac(Hmac(Hmac(Hmac(Encoding.UTF8.GetBytes("AWS4" + m.SecretKey), data), m.Regiao), "s3"), "aws4_request");
        var assinatura = Hex(Hmac(k, paraAssinar));
        return $"{m.Endpoint}{caminho}?{consultaTexto}&X-Amz-Signature={assinatura}";
    }

    private static byte[] Hmac(byte[] chave, string texto) => HMACSHA256.HashData(chave, Encoding.UTF8.GetBytes(texto));
    private static string Hex(byte[] b) => Convert.ToHexString(b).ToLowerInvariant();

    private static string Codificar(string s, bool mantemBarra = false)
    {
        var sb = new StringBuilder();
        foreach (var b in Encoding.UTF8.GetBytes(s))
        {
            var c = (char)b;
            if (char.IsAsciiLetterOrDigit(c) || c is '-' or '_' or '.' or '~' || (mantemBarra && c == '/')) sb.Append(c);
            else sb.Append('%').Append(b.ToString("X2"));
        }
        return sb.ToString();
    }
}
