// Exportação client-side (Excel + PDF Executivo) — espelha os serviços
// equivalentes do backend (backend/src/services/excelExport.service.js e
// pdfExecutivo.service.js) para que os botões funcionem com o frontend
// standalone. Ver Plano de Projeto, secção 8.3.

import * as XLSX from "xlsx";
import jsPDF from "jspdf";

function nomeArtistaOuTodos(artistaNome) {
  return artistaNome || "Todos os Artistas";
}

export function exportarExcel({ vindas, custos, fornecedores, filtros }) {
  const wb = XLSX.utils.book_new();
  const cabecalho = [
    [`SGBILE — Relatório de Logística de Eventos`],
    [`Artista: ${nomeArtistaOuTodos(filtros.artistaNome)}  ·  Período: ${filtros.dataInicio || "início"} a ${filtros.dataFim || "atual"}  ·  Gerado em ${new Date().toLocaleString("pt-PT")}`],
    [],
  ];

  // Aba Vindas
  const linhasVindas = vindas.map((v) => {
    const variacao = v.orcamentoAlocado ? Math.round(((v.custoReal - v.orcamentoAlocado) / v.orcamentoAlocado) * 100) : 0;
    return [v.artistaNome, v.eventoNome, v.dataShow, v.statusOperacao, v.statusVisto, v.hotelNome, v.orcamentoAlocado || 0, v.custoReal || 0, variacao];
  });
  const abaVindas = XLSX.utils.aoa_to_sheet([
    ...cabecalho,
    ["Artista", "Evento", "Data do Show", "Status Operação", "Status Visto", "Hotel", "Orçamento Alocado (MZN)", "Custo Real (MZN)", "Variação (%)"],
    ...linhasVindas,
  ]);
  abaVindas["!cols"] = new Array(9).fill({ wch: 20 });
  XLSX.utils.book_append_sheet(wb, abaVindas, "Vindas");

  // Aba Custos
  const linhasCustos = custos.map((c) => [c.categoria, c.orcamento, c.real, Math.round(((c.real - c.orcamento) / c.orcamento) * 100)]);
  const abaCustos = XLSX.utils.aoa_to_sheet([
    ...cabecalho,
    ["Categoria", "Orçamento (MZN)", "Real (MZN)", "Variação (%)"],
    ...linhasCustos,
  ]);
  abaCustos["!cols"] = new Array(4).fill({ wch: 22 });
  XLSX.utils.book_append_sheet(wb, abaCustos, "Custos por Categoria");

  // Aba Fornecedores
  const linhasFornecedores = fornecedores.map((f) => [f.nome, f.categoria, f.slaScore]);
  const abaFornecedores = XLSX.utils.aoa_to_sheet([
    ...cabecalho,
    ["Fornecedor", "Categoria", "Score de SLA (%)"],
    ...linhasFornecedores,
  ]);
  abaFornecedores["!cols"] = new Array(3).fill({ wch: 26 });
  XLSX.utils.book_append_sheet(wb, abaFornecedores, "Fornecedores");

  XLSX.writeFile(wb, `sgbile-relatorio-${Date.now()}.xlsx`);
}

export function exportarPdfExecutivo({ tenant, vindas, custos, fornecedores, filtros }) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 14;
  let y = 0;

  doc.setFillColor(27, 42, 74);
  doc.rect(0, 0, pageWidth, 24, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text("Relatório Executivo SGBILE", marginX, 11);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(217, 164, 65);
  doc.text(`${tenant?.name || tenant?.nome || "Tenant"}  ·  ${tenant?.eventoAtivo || ""}`, marginX, 18);

  y = 32;
  doc.setFontSize(8.5);
  doc.setTextColor(90, 95, 102);
  doc.text(
    `Filtros aplicados — Artista: ${nomeArtistaOuTodos(filtros.artistaNome)}  ·  Período: ${filtros.dataInicio || "início"} a ${filtros.dataFim || "atual"}  ·  Gerado em ${new Date().toLocaleString("pt-PT")}`,
    marginX, y
  );

  const totalOrcamento = custos.reduce((s, c) => s + c.orcamento, 0);
  const totalReal = custos.reduce((s, c) => s + c.real, 0);
  const execucao = totalOrcamento ? Math.round((totalReal / totalOrcamento) * 100) : 0;
  const concluidas = vindas.filter((v) => v.statusOperacao === "concluido").length;

  const titulo = (texto) => {
    y += 9;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(27, 42, 74);
    doc.text(texto, marginX, y);
    y += 2;
    doc.setDrawColor(230, 233, 237);
    doc.line(marginX, y, pageWidth - marginX, y);
    y += 6;
  };

  titulo("Resumo Estatístico");
  const kpis = [
    ["Total de Vindas no Período", String(vindas.length)],
    ["Vindas Concluídas", String(concluidas)],
    ["Orçamento Total", `${totalOrcamento.toLocaleString()} MZN`],
    ["Execução Orçamental", `${execucao}%`],
  ];
  doc.setFontSize(10);
  kpis.forEach(([label, valor]) => {
    doc.setFont("helvetica", "bold");
    doc.setTextColor(90, 95, 102);
    doc.text(`${label}:`, marginX, y);
    doc.setTextColor(27, 42, 74);
    doc.text(valor, marginX + 75, y);
    y += 6;
  });

  const tabela = (cabecalhos, larguras, linhas) => {
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.setFillColor(27, 42, 74);
    doc.rect(marginX, y - 4, larguras.reduce((a, b) => a + b, 0), 7, "F");
    doc.setTextColor(255, 255, 255);
    let x = marginX;
    cabecalhos.forEach((c, i) => {
      doc.text(c, x + 1.5, y);
      x += larguras[i];
    });
    y += 6;
    doc.setFont("helvetica", "normal");
    doc.setTextColor(20, 20, 20);
    linhas.forEach((linha) => {
      x = marginX;
      linha.forEach((valor, i) => {
        doc.text(String(valor), x + 1.5, y, { maxWidth: larguras[i] - 3 });
        x += larguras[i];
      });
      y += 5.5;
    });
  };

  titulo("Vindas no Período");
  tabela(
    ["Artista", "Data", "Status", "Visto", "Custo Real (MZN)"],
    [55, 28, 32, 28, 37],
    vindas.slice(0, 18).map((v) => [v.artistaNome, v.dataShow || "—", v.statusOperacao, v.statusVisto, (v.custoReal || 0).toLocaleString()])
  );

  titulo("Custos por Categoria");
  tabela(
    ["Categoria", "Orçamento (MZN)", "Real (MZN)", "Variação"],
    [60, 45, 45, 30],
    custos.map((c) => [c.categoria, c.orcamento.toLocaleString(), c.real.toLocaleString(), `${Math.round(((c.real - c.orcamento) / c.orcamento) * 100)}%`])
  );

  titulo("Fiabilidade de Fornecedores (SLA)");
  tabela(
    ["Fornecedor", "Categoria", "SLA"],
    [85, 65, 30],
    fornecedores.map((f) => [f.nome, f.categoria, `${f.slaScore}%`])
  );

  doc.save(`sgbile-relatorio-executivo-${Date.now()}.pdf`);
}
