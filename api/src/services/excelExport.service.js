// Serviço de exportação Excel — equivalente ao "pandas/openpyxl" descrito
// no Plano de Projeto (secção 8.3), aqui implementado com ExcelJS em Node
// para manter tudo num único runtime no protótipo.

import ExcelJS from "exceljs";
import { CircuitBreaker } from "../lib/circuitBreaker.js";

// Protege a exportação Excel: se ExcelJS começar a demorar demasiado (lote
// enorme, memória sob pressão) ou a falhar repetidamente, o circuito abre
// e passa a devolver erro imediato (fail-fast) em vez de deixar pedidos
// acumularem-se e derrubarem o processo inteiro.
const disjuntorExcel = new CircuitBreaker({
  nome: "exportacao-excel",
  limiteFalhas: 3,
  tempoResetMs: 20000,
  timeoutOperacaoMs: 20000,
});

const CORES = {
  navy: "1B2A4A",
  dourado: "D9A441",
  cinzaClaro: "F4F7FA",
};

function cabecalhoFiltro(sheet, { artistaNome, dataInicio, dataFim }) {
  sheet.mergeCells("A1:F1");
  sheet.getCell("A1").value = "SGBILE — Relatório de Logística de Eventos";
  sheet.getCell("A1").font = { bold: true, size: 14, color: { argb: "FF" + CORES.navy } };

  sheet.mergeCells("A2:F2");
  sheet.getCell("A2").value =
    `Artista: ${artistaNome || "Todos os Artistas"}  ·  Período: ${dataInicio || "início"} a ${dataFim || "atual"}  ·  Gerado em ${new Date().toLocaleString("pt-PT")}`;
  sheet.getCell("A2").font = { italic: true, size: 9, color: { argb: "FF5A5F66" } };
  sheet.addRow([]);
}

function estiloCabecalhoTabela(row) {
  row.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF" + CORES.navy } };
    cell.alignment = { vertical: "middle" };
  });
}

/**
 * Gera um workbook Excel com as vindas filtradas, custos agregados e
 * fornecedores — pronto para o diretor financeiro auditar.
 * @returns {Promise<Buffer>}
 */
export async function gerarExcelRelatorio(dados) {
  return disjuntorExcel.executar(
    () => gerarExcelRelatorioInterno(dados),
    () => {
      // Fallback degradado: nunca deixar o pedido "pendurado" — devolve um
      // erro estruturado que o frontend já sabe interpretar (ver api.js),
      // sugerindo tentar exportação parcial ou tentar novamente mais tarde.
      const erro = new Error("Exportação Excel temporariamente indisponível (sobrecarga). Tenta novamente dentro de instantes.");
      erro.code = "exportacao_indisponivel";
      throw erro;
    }
  );
}

export function statusDisjuntorExcel() {
  return disjuntorExcel.status();
}

async function gerarExcelRelatorioInterno({ vindas, custos, fornecedores, filtros }) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "SGBILE";
  workbook.created = new Date();

  // ---------- Aba: Vindas (histórico filtrado) ----------
  const abaVindas = workbook.addWorksheet("Vindas");
  cabecalhoFiltro(abaVindas, filtros);

  const headerRow = abaVindas.addRow([
    "Artista", "Evento", "Data do Show", "Status Operação",
    "Status Visto", "Hotel", "Orçamento Alocado (MZN)", "Custo Real (MZN)", "Variação (%)",
  ]);
  estiloCabecalhoTabela(headerRow);

  vindas.forEach((v, i) => {
    const variacao = v.orcamentoAlocado ? Math.round(((v.custoReal - v.orcamentoAlocado) / v.orcamentoAlocado) * 100) : 0;
    const row = abaVindas.addRow([
      v.artistaNome, v.eventoNome, v.dataShow, v.statusOperacao,
      v.statusVisto, v.hotelNome, v.orcamentoAlocado || 0, v.custoReal || 0, variacao,
    ]);
    if (i % 2 === 1) {
      row.eachCell((cell) => {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF" + CORES.cinzaClaro } };
      });
    }
  });
  abaVindas.columns.forEach((col) => (col.width = 20));

  // ---------- Aba: Custos por Categoria ----------
  const abaCustos = workbook.addWorksheet("Custos por Categoria");
  cabecalhoFiltro(abaCustos, filtros);
  const headerCustos = abaCustos.addRow(["Categoria", "Orçamento (MZN)", "Real (MZN)", "Variação (%)"]);
  estiloCabecalhoTabela(headerCustos);
  custos.forEach((c) => {
    const variacao = Math.round(((c.real - c.orcamento) / c.orcamento) * 100);
    abaCustos.addRow([c.categoria, c.orcamento, c.real, variacao]);
  });
  abaCustos.columns.forEach((col) => (col.width = 22));

  // ---------- Aba: Fornecedores (SLA) ----------
  const abaFornecedores = workbook.addWorksheet("Fornecedores");
  cabecalhoFiltro(abaFornecedores, filtros);
  const headerForn = abaFornecedores.addRow(["Fornecedor", "Categoria", "Score de SLA (%)"]);
  estiloCabecalhoTabela(headerForn);
  fornecedores.forEach((f) => abaFornecedores.addRow([f.nome, f.categoria, f.slaScore]));
  abaFornecedores.columns.forEach((col) => (col.width = 26));

  return workbook.xlsx.writeBuffer();
}
