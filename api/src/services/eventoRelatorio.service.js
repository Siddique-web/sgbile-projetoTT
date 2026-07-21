import ExcelJS from "exceljs";
import PDFDocument from "pdfkit";
import { calcularEstatisticasVisaoGeral, montarPacoteRelatorioEvento } from "./eventoInteligencia.service.js";
import { calcularCustoRecurso, calcularCustoIntegrante } from "./custoCalculadora.service.js";

const NAVY = "1B2A4A";
const DOURADO = "D9A441";

function estadoRecebimento(r) {
  return r.confirmadoRecebimento ? "Recebido" : "Pendente";
}

function estiloHeader(row) {
  row.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF" + NAVY } };
  });
}

export async function gerarExcelInteligenciaEventos(tenantData) {
  const stats = calcularEstatisticasVisaoGeral(tenantData);
  const wb = new ExcelJS.Workbook();
  wb.creator = "SGBILE";

  const resumo = wb.addWorksheet("Resumo Executivo");
  resumo.addRow(["SGBILE — Relatório de Inteligência de Eventos"]);
  resumo.addRow([`Gerado em ${new Date().toLocaleString("pt-PT")}`]);
  resumo.addRow([]);
  resumo.addRow(["Total Eventos", stats.totalEventos]);
  resumo.addRow(["Orçamento Total (MZN)", stats.totalOrcamento]);
  resumo.addRow(["Gasto Real (MZN)", stats.totalGasto]);
  resumo.addRow(["Alugueres (MZN)", stats.totalAlugueres]);
  resumo.addRow(["Integrantes (MZN)", stats.totalIntegrantes]);
  resumo.addRow(["Lucro/Prejuízo (MZN)", stats.lucroPrejuizoGlobal]);
  resumo.addRow(["Recursos Próprios (qtd)", stats.posicaoAtivos.proprios]);
  resumo.addRow(["Recursos Alugados (qtd)", stats.posicaoAtivos.alugados]);
  if (stats.recomendacaoCompra) resumo.addRow(["Recomendação", stats.recomendacaoCompra]);

  const eventos = wb.addWorksheet("Eventos");
  const h1 = eventos.addRow([
    "Evento", "Tipo", "Status", "Orçamento", "Gasto Real", "Alugueres", "Integrantes", "Logística", "ROI %", "Lucro/Prejuízo", "Alerta Calibre",
  ]);
  estiloHeader(h1);
  stats.eventos.forEach((e) => {
    eventos.addRow([
      e.nome, e.tipoLabel || e.tipoEvento, e.statusEvento, e.orcamento, e.custoRealCalculado,
      e.custoAlugueres, e.custoIntegrantes, e.custoLogistica, e.roiPercentual, e.lucroPrejuizo, e.alertaCalibre || "",
    ]);
  });
  eventos.columns.forEach((c) => (c.width = 18));

  const materiais = wb.addWorksheet("Materiais Alugados");
  const h2 = materiais.addRow([
    "Evento", "Item", "Categoria", "Próprio/Alugado", "Unidade Cobrança", "Orçamento Unit.", "Qtd", "Horas/Dias", "Custo Total", "Recebido",
  ]);
  estiloHeader(h2);
  (tenantData.eventoRecursosAlocados || []).forEach((r) => {
    const ev = tenantData.eventos.find((e) => e.id === r.eventoId);
    materiais.addRow([
      ev?.nome, r.nomeItem, r.categoria, r.tipoPropriedade, r.unidadeCobranca || "UNIDADE",
      r.orcamentoUnitario ?? r.custoAluguer, r.quantidadeNecessaria,
      r.tempoAluguerHoras || r.tempoAluguerDias || "", calcularCustoRecurso(r), estadoRecebimento(r),
    ]);
  });
  materiais.columns.forEach((c) => (c.width = 16));

  const rh = wb.addWorksheet("Integrantes RH");
  const h3 = rh.addRow([
    "Evento", "Integrante", "Função", "Contrato", "Modalidade", "Valor Unit.", "Horas", "Dias", "Custo Total", "Comitiva",
  ]);
  estiloHeader(h3);
  (tenantData.eventoIntegrantes || []).forEach((ei) => {
    const ev = tenantData.eventos.find((e) => e.id === ei.eventoId);
    const integ = (tenantData.integrantes || []).find((i) => i.id === ei.integranteId);
    const com = tenantData.comitivas.find((c) => c.id === ei.comitivaId);
    rh.addRow([
      ev?.nome, integ?.nome, ei.funcaoNoEvento, ei.tipoContrato, ei.modalidadeRemuneracao || "",
      ei.valorUnitario ?? ei.valorAReceber, ei.tempoHoras || "", ei.tempoDias || "",
      calcularCustoIntegrante(ei), com?.nome || "",
    ]);
  });
  rh.columns.forEach((c) => (c.width = 16));

  const porTipo = wb.addWorksheet("Histórico por Tipo");
  const h4 = porTipo.addRow(["Tipo Evento", "Edições", "Média Gasto", "Média Alugueres", "Média Orçamento"]);
  estiloHeader(h4);
  (stats.historicoPorTipo || []).forEach((h) => {
    porTipo.addRow([h.label, h.totalEdicoes, h.mediaGasto, h.mediaAlugueres, h.mediaOrcamento]);
  });

  return wb.xlsx.writeBuffer();
}

export async function gerarExcelEventoUnico(pacote) {
  const wb = new ExcelJS.Workbook();
  const s = wb.addWorksheet("Resumo");
  s.addRow([`Evento: ${pacote.evento.nome}`]);
  s.addRow([`Tipo: ${pacote.tipoInfo?.label || pacote.evento.tipoEvento}`]);
  s.addRow([`Orçamento: ${pacote.financeiro.orcamento} MZN`]);
  s.addRow([`Gasto: ${pacote.financeiro.custoRealCalculado} MZN`]);
  s.addRow([`ROI: ${pacote.financeiro.roiPercentual}%`]);

  const m = wb.addWorksheet("Materiais");
  const hm = m.addRow(["Item", "Tipo", "Unidade", "Orç. Unit.", "Qtd", "Tempo", "Custo Total", "Recebido"]);
  estiloHeader(hm);
  pacote.recursos.forEach((r) => {
    m.addRow([
      r.nomeItem, r.tipoPropriedade, r.unidadeCobranca, r.orcamentoUnitario ?? r.custoAluguer,
      r.quantidadeNecessaria, r.tempoAluguerHoras || r.tempoAluguerDias, r.custoTotalCalculado, estadoRecebimento(r),
    ]);
  });

  const i = wb.addWorksheet("Integrantes");
  const hi = i.addRow(["Nome", "Função", "Modalidade", "Valor", "Horas", "Dias", "Custo Total"]);
  estiloHeader(hi);
  pacote.integrantes.forEach((ei) => {
    i.addRow([
      ei.integrante?.nome, ei.funcaoNoEvento, ei.modalidadeRemuneracao,
      ei.valorUnitario ?? ei.valorAReceber, ei.tempoHoras, ei.tempoDias, ei.custoTotalCalculado,
    ]);
  });

  return wb.xlsx.writeBuffer();
}

export function gerarPdfInteligenciaEventos(tenantData) {
  const stats = calcularEstatisticasVisaoGeral(tenantData);
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 40 });
    const chunks = [];
    doc.on("data", (c) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    doc.rect(0, 0, doc.page.width, 60).fill("#" + NAVY);
    doc.fillColor("#FFFFFF").fontSize(16).font("Helvetica-Bold")
      .text("SGBILE — Relatório Executivo de Eventos", 40, 22);
    doc.fontSize(9).font("Helvetica").text(tenantData.tenant?.nome || "", 40, 42);

    doc.fillColor("#1A1A1A").fontSize(11).text(`Gerado: ${new Date().toLocaleString("pt-PT")}`, 40, 75);
    doc.moveDown();
    doc.font("Helvetica-Bold").text("KPIs Globais");
    doc.font("Helvetica").fontSize(10);
    doc.text(`Eventos: ${stats.totalEventos}  |  Orçamento: ${stats.totalOrcamento.toLocaleString()} MZN  |  Gasto: ${stats.totalGasto.toLocaleString()} MZN`);
    doc.text(`Alugueres: ${stats.totalAlugueres.toLocaleString()} MZN  |  Integrantes: ${stats.totalIntegrantes.toLocaleString()} MZN  |  Lucro/Prejuízo: ${stats.lucroPrejuizoGlobal.toLocaleString()} MZN`);
    doc.text(`Ativos — Próprios: ${stats.posicaoAtivos.proprios}  |  Alugados: ${stats.posicaoAtivos.alugados}`);
    if (stats.recomendacaoCompra) doc.text(`Recomendação: ${stats.recomendacaoCompra}`);

    doc.moveDown().font("Helvetica-Bold").text("Eventos");
    stats.eventos.slice(0, 12).forEach((e) => {
      doc.font("Helvetica").fontSize(9).text(
        `• ${e.nome} (${e.tipoLabel}) — Gasto ${e.custoRealCalculado.toLocaleString()} / Orç. ${e.orcamento.toLocaleString()} MZN — ROI ${e.roiPercentual}%${e.alertaCalibre ? " ⚠ " + e.alertaCalibre : ""}`
      );
    });

    doc.end();
  });
}

export async function gerarExcelCronograma(pacote) {
  const wb = new ExcelJS.Workbook();
  const s = wb.addWorksheet("Cronograma");
  s.addRow([`Cronograma — ${pacote.evento.nome}`]);
  s.addRow([`Gerado: ${new Date().toLocaleString("pt-PT")}`]);
  s.addRow([]);
  const h = s.addRow(["Data/Hora", "Tipo", "Título", "Detalhe", "Estado"]);
  estiloHeader(h);
  (pacote.cronograma || []).forEach((item) => {
    const ts = item.timestamp ? new Date(item.timestamp).toLocaleString("pt-PT") : "—";
    s.addRow([ts, item.tipo, item.titulo, item.detalhe, item.confirmado ? "Confirmado" : "Pendente"]);
  });
  s.columns.forEach((c) => (c.width = 22));
  return wb.xlsx.writeBuffer();
}

export function gerarPdfCronograma(pacote) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 40 });
    const chunks = [];
    doc.on("data", (c) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    doc.rect(0, 0, doc.page.width, 60).fill("#" + NAVY);
    doc.fillColor("#FFFFFF").fontSize(14).font("Helvetica-Bold")
      .text(`Cronograma — ${pacote.evento.nome}`, 40, 22);
    doc.fontSize(9).font("Helvetica").text(`Gerado: ${new Date().toLocaleString("pt-PT")}`, 40, 42);

    doc.fillColor("#1A1A1A").fontSize(10).font("Helvetica");
    let y = 80;
    (pacote.cronograma || []).forEach((item) => {
      if (y > 720) { doc.addPage(); y = 50; }
      const ts = item.timestamp ? new Date(item.timestamp).toLocaleString("pt-PT") : "—";
      doc.font("Helvetica-Bold").text(`${ts} — ${item.titulo}`, 40, y);
      doc.font("Helvetica").fontSize(9).text(`${item.tipo} · ${item.detalhe}`, 40, y + 14);
      doc.text(`Estado: ${item.confirmado ? "Confirmado" : "Pendente"}`, 40, y + 28);
      y += 48;
    });

    doc.end();
  });
}

export function gerarPdfEventoUnico(pacote) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 40 });
    const chunks = [];
    doc.on("data", (c) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    doc.rect(0, 0, doc.page.width, 60).fill("#" + NAVY);
    doc.fillColor("#FFFFFF").fontSize(14).font("Helvetica-Bold").text(pacote.evento.nome, 40, 20, { width: 500 });
    doc.fontSize(9).text(pacote.tipoInfo?.label || pacote.evento.tipoEvento, 40, 40);

    doc.fillColor("#1A1A1A").fontSize(10).font("Helvetica");
    doc.text(`Orçamento: ${pacote.financeiro.orcamento.toLocaleString()} MZN`, 40, 75);
    doc.text(`Gasto calculado: ${pacote.financeiro.custoRealCalculado.toLocaleString()} MZN | ROI: ${pacote.financeiro.roiPercentual}%`);
    doc.text(`Alugueres: ${pacote.financeiro.custoAlugueres.toLocaleString()} | Integrantes: ${pacote.financeiro.custoIntegrantes.toLocaleString()} | Logística: ${pacote.financeiro.custoLogistica.toLocaleString()}`);

    doc.moveDown().font("Helvetica-Bold").text("Materiais / Ferramentas");
    pacote.recursos.forEach((r) => {
      doc.font("Helvetica").fontSize(9).text(
        `• ${r.nomeItem} [${r.tipoPropriedade}] — ${(r.custoTotalCalculado || 0).toLocaleString()} MZN — Recebimento: ${estadoRecebimento(r)}`
      );
    });

    doc.moveDown().font("Helvetica-Bold").text("Integrantes");
    pacote.integrantes.forEach((ei) => {
      doc.font("Helvetica").fontSize(9).text(
        `• ${ei.integrante?.nome || "—"} — ${ei.funcaoNoEvento} — ${(ei.custoTotalCalculado || 0).toLocaleString()} MZN (${ei.modalidadeRemuneracao || ei.tipoContrato})`
      );
    });

    if (pacote.historico?.totalEdicoes > 1) {
      doc.moveDown().font("Helvetica-Bold").text("Comparativo de Calibre");
      doc.font("Helvetica").fontSize(9).text(
        `Média histórica deste tipo: ${pacote.historico.mediaGasto.toLocaleString()} MZN (alugueres médios: ${pacote.historico.mediaAlugueres.toLocaleString()} MZN)`
      );
    }

    doc.end();
  });
}
