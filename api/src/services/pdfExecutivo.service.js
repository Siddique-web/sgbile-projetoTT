// Serviço de exportação do "PDF Executivo" do motor de BI — ver Plano de
// Projeto, secção 8.3. Resumo estatístico + tabelas, pensado para
// apresentação em reuniões de diretoria.

import PDFDocument from "pdfkit";
import { CircuitBreaker } from "../lib/circuitBreaker.js";

const disjuntorPdf = new CircuitBreaker({
  nome: "exportacao-pdf-executivo",
  limiteFalhas: 3,
  tempoResetMs: 20000,
  timeoutOperacaoMs: 20000,
});

const CORES = {
  navy: "#1B2A4A",
  dourado: "#D9A441",
  verde: "#2E7D4F",
  vermelho: "#B33A3A",
  cinza: "#5A5F66",
  cinzaClaro: "#EDEFF2",
};

function tituloSecao(doc, texto) {
  doc.moveDown(0.8);
  doc.font("Helvetica-Bold").fontSize(13).fillColor(CORES.navy).text(texto);
  doc
    .moveTo(doc.x, doc.y + 3)
    .lineTo(doc.page.width - doc.page.margins.right, doc.y + 3)
    .strokeColor(CORES.cinzaClaro)
    .lineWidth(1)
    .stroke();
  doc.moveDown(0.4);
}

function linhaTabela(doc, colunas, larguras, { header = false } = {}) {
  const startX = doc.page.margins.left;
  let x = startX;
  const y = doc.y;
  doc.font(header ? "Helvetica-Bold" : "Helvetica").fontSize(9).fillColor(header ? "#FFFFFF" : "#1A1A1A");

  if (header) {
    doc.rect(startX, y - 3, larguras.reduce((a, b) => a + b, 0), 18).fill(CORES.navy);
    doc.fillColor("#FFFFFF");
  }

  colunas.forEach((texto, i) => {
    doc.text(String(texto), x + 4, y, { width: larguras[i] - 8, ellipsis: true });
    x += larguras[i];
  });
  doc.moveDown(0.9);
}

/**
 * Gera o PDF Executivo do motor de BI.
 * @returns {Promise<Buffer>}
 */
export function gerarPdfExecutivo(dados) {
  return disjuntorPdf.executar(
    () => gerarPdfExecutivoInterno(dados),
    () => {
      const erro = new Error("Exportação PDF temporariamente indisponível (sobrecarga). Tenta novamente dentro de instantes.");
      erro.code = "exportacao_indisponivel";
      throw erro;
    }
  );
}

export function statusDisjuntorPdf() {
  return disjuntorPdf.status();
}

function gerarPdfExecutivoInterno({ tenant, vindas, custos, fornecedores, filtros }) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ size: "A4", margin: 40, bufferPages: true });
      const chunks = [];
      doc.on("data", (c) => chunks.push(c));
      doc.on("end", () => resolve(Buffer.concat(chunks)));
      doc.on("error", reject);

      // Cabeçalho
      doc.rect(0, 0, doc.page.width, 70).fill(CORES.navy);
      doc.fillColor("#FFFFFF").font("Helvetica-Bold").fontSize(17).text("Relatório Executivo SGBILE", 40, 20);
      doc
        .fontSize(10)
        .font("Helvetica")
        .fillColor(CORES.dourado)
        .text(`${tenant?.nome || "Tenant"}  ·  ${tenant?.eventoAtivo || ""}`, 40, 44);
      doc.moveDown(3);
      doc.x = 40;

      doc
        .fontSize(9)
        .fillColor(CORES.cinza)
        .text(
          `Filtros aplicados — Artista: ${filtros.artistaNome || "Todos os Artistas"}  ·  Período: ${filtros.dataInicio || "início"} a ${filtros.dataFim || "atual"}  ·  Gerado em ${new Date().toLocaleString("pt-PT")}`
        );

      // Resumo estatístico
      const totalOrcamento = custos.reduce((s, c) => s + c.orcamento, 0);
      const totalReal = custos.reduce((s, c) => s + c.real, 0);
      const execucao = totalOrcamento ? Math.round((totalReal / totalOrcamento) * 100) : 0;
      const totalVindas = vindas.length;
      const vindasConcluidas = vindas.filter((v) => v.statusOperacao === "concluido").length;

      tituloSecao(doc, "Resumo Estatístico");
      const kpis = [
        ["Total de Vindas no Período", String(totalVindas)],
        ["Vindas Concluídas", String(vindasConcluidas)],
        ["Orçamento Total", `${totalOrcamento.toLocaleString()} MZN`],
        ["Execução Orçamental", `${execucao}%`],
      ];
      kpis.forEach(([label, valor]) => {
        doc
          .font("Helvetica-Bold").fontSize(10).fillColor(CORES.cinza).text(`${label}: `, { continued: true })
          .font("Helvetica-Bold").fillColor(CORES.navy).text(valor);
      });

      // Tabela de vindas
      tituloSecao(doc, "Vindas no Período");
      const largurasVindas = [110, 70, 80, 90, 105];
      linhaTabela(doc, ["Artista", "Data Show", "Status", "Visto", "Custo Real (MZN)"], largurasVindas, { header: true });
      vindas.slice(0, 20).forEach((v) => {
        linhaTabela(doc, [v.artistaNome, v.dataShow || "—", v.statusOperacao, v.statusVisto, (v.custoReal || 0).toLocaleString()], largurasVindas);
      });
      if (vindas.length > 20) {
        doc.font("Helvetica-Oblique").fontSize(8).fillColor(CORES.cinza).text(`+ ${vindas.length - 20} vindas adicionais não exibidas neste resumo.`);
      }

      // Tabela de custos
      tituloSecao(doc, "Custos por Categoria");
      const largurasCustos = [150, 100, 100, 100];
      linhaTabela(doc, ["Categoria", "Orçamento (MZN)", "Real (MZN)", "Variação"], largurasCustos, { header: true });
      custos.forEach((c) => {
        const variacao = Math.round(((c.real - c.orcamento) / c.orcamento) * 100);
        linhaTabela(doc, [c.categoria, c.orcamento.toLocaleString(), c.real.toLocaleString(), `${variacao > 0 ? "+" : ""}${variacao}%`], largurasCustos);
      });

      // Tabela de fornecedores
      tituloSecao(doc, "Fiabilidade de Fornecedores (SLA)");
      const largurasForn = [220, 150, 80];
      linhaTabela(doc, ["Fornecedor", "Categoria", "SLA (%)"], largurasForn, { header: true });
      fornecedores.forEach((f) => {
        linhaTabela(doc, [f.nome, f.categoria, `${f.slaScore}%`], largurasForn);
      });

      doc
        .moveDown(1)
        .fontSize(7.5)
        .font("Helvetica-Oblique")
        .fillColor(CORES.cinza)
        .text("Relatório gerado automaticamente pelo Motor de Analytics do SGBILE.", { align: "center" });

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}
