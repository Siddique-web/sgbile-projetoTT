import { format, parse } from "fast-csv";
import { Readable, Writable } from "node:stream";
import { pipeline } from "node:stream/promises";

/**
 * Exportação de grandes volumes em streaming — nunca constrói o CSV
 * inteiro em memória. `linhasAsyncIterable` pode ser um array (para
 * volumes pequenos) ou, idealmente, um async generator que lê da base de
 * dados em lotes (ex: `SELECT ... LIMIT 500 OFFSET n`), para que
 * milhares/milhões de linhas nunca estejam todas na RAM ao mesmo tempo.
 *
 * @param {Response} res  Resposta Express — o pipeline escreve diretamente
 *                        para o socket HTTP, com backpressure nativo do
 *                        Node (se o cliente for lento a receber, o stream
 *                        de leitura da BD também abranda automaticamente).
 */
export async function exportarCsvStreaming(res, { nomeFicheiro, cabecalhos, linhasAsyncIterable }) {
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="${nomeFicheiro}"`);

  const csvStream = format({ headers: cabecalhos });
  const origem = Readable.from(linhasAsyncIterable);

  origem.on("data", (linha) => csvStream.write(linha));
  origem.on("end", () => csvStream.end());
  origem.on("error", (err) => csvStream.emit("error", err));

  await pipeline(csvStream, res);
}

/**
 * Importação de CSV em streaming, linha a linha, com backpressure: o
 * `processarLote` só é chamado quando o lote atinge `tamanhoLote`, e o
 * stream de leitura pausa automaticamente enquanto o lote anterior ainda
 * está a ser processado (gravado na BD) — isto é o que evita "Process Out
 * of Memory" quando alguém carrega um CSV de checklist com 200 mil linhas.
 *
 * @param {NodeJS.ReadableStream} streamEntrada  Ex: fs.createReadStream(caminho) ou req (upload direto).
 * @param {Function} processarLote               async (lote: object[]) => void
 * @param {number} tamanhoLote
 */
export async function importarCsvStreaming(streamEntrada, processarLote, tamanhoLote = 500) {
  let lote = [];
  let totalProcessado = 0;
  let totalErros = 0;
  const erros = [];

  const parser = parse({ headers: true, trim: true, ignoreEmpty: true });

  const sumidouro = new Writable({
    objectMode: true,
    async write(linha, _enc, callback) {
      lote.push(linha);
      if (lote.length >= tamanhoLote) {
        try {
          await processarLote(lote);
          totalProcessado += lote.length;
        } catch (err) {
          totalErros += lote.length;
          erros.push({ lote: Math.floor(totalProcessado / tamanhoLote), mensagem: err.message });
        }
        lote = [];
      }
      // Só chama callback depois do lote anterior estar processado —
      // é isto que aplica backpressure: o parser não lê a linha seguinte
      // do ficheiro enquanto o callback não for chamado.
      callback();
    },
    async final(callback) {
      if (lote.length > 0) {
        try {
          await processarLote(lote);
          totalProcessado += lote.length;
        } catch (err) {
          totalErros += lote.length;
          erros.push({ lote: "final", mensagem: err.message });
        }
      }
      callback();
    },
  });

  await pipeline(streamEntrada, parser, sumidouro);
  return { totalProcessado, totalErros, erros: erros.slice(0, 20) };
}
