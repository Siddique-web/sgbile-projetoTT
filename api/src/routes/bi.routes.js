import { Router } from "express";
import { gerarExcelRelatorio } from "../services/excelExport.service.js";
import { gerarPdfExecutivo } from "../services/pdfExecutivo.service.js";
import { limitarExportacao } from "../middleware/rateLimiter.js";
import { cacheResposta } from "../lib/cache.js";
import { calcularCustosPorCategoria } from "../services/eventoInteligencia.service.js";
import {
  calcularMargemParceiros,
  calcularMatrizHoteis,
  calcularRoiArtistas,
  calcularInventario,
  calcularGargalos,
  calcularComprasMaterial,
} from "../services/biAnalitico.service.js";

const router = Router();

// Aplica os filtros combináveis de artista + período sobre as vindas do
// tenant. Usado por todos os endpoints de BI e pelos dois exportadores,
// garantindo que o que se vê em ecrã é exatamente o que sai no ficheiro.
function filtrarVindas(tenantData, { artistaId, dataInicio, dataFim }) {
  let vindas = tenantData.vindas;
  if (artistaId) vindas = vindas.filter((v) => v.artistaId === Number(artistaId));
  if (dataInicio) vindas = vindas.filter((v) => v.dataShow >= dataInicio);
  if (dataFim) vindas = vindas.filter((v) => v.dataShow <= dataFim);

  return vindas.map((v) => {
    const artista = tenantData.artistas.find((a) => a.id === v.artistaId);
    return { ...v, artistaNome: artista?.nome || "Desconhecido" };
  });
}

function nomeArtistaFiltro(tenantData, artistaId) {
  if (!artistaId) return null;
  return tenantData.artistas.find((a) => a.id === Number(artistaId))?.nome || null;
}

// Calcula a taxa de conformidade do checklist de um evento:
// percentagem de itens com statusSemaforo 'verde' (100% entregue).
function taxaConformidadeChecklist(checklist) {
  if (checklist.length === 0) return null;
  const verdes = checklist.filter((c) => c.statusSemaforo === "verde").length;
  return Math.round((verdes / checklist.length) * 100);
}

// GET /api/bi/custos — custos por categoria (budget vs. real) calculados dos dados reais
router.get("/custos", (req, res) => {
  const { eventoId } = req.query;
  res.json(calcularCustosPorCategoria(req.tenantData, eventoId || null));
});

// GET /api/bi/resumo-financeiro — agregação calculada no servidor.
// Cacheado 20s por tenant: é a rota mais chamada do dashboard (polling do
// AppDataContext no frontend) e o cálculo agregado não muda pedido a
// pedido — poupa CPU sob carga alta sem servir dados sensivelmente
// desatualizados (20s é impercetível para um dashboard de gestão).
router.get("/resumo-financeiro", cacheResposta("resumo-financeiro", 20000), (req, res) => {
  const custos = req.tenantData.custos;
  const totalOrcamento = custos.reduce((s, c) => s + c.orcamento, 0);
  const totalReal = custos.reduce((s, c) => s + c.real, 0);
  const execucaoPercentual = totalOrcamento ? Math.round((totalReal / totalOrcamento) * 100) : 0;

  const variancaPorCategoria = custos.map((c) => ({
    categoria: c.categoria,
    variacaoPercentual: Math.round(((c.real - c.orcamento) / c.orcamento) * 100),
  }));

  res.json({ totalOrcamento, totalReal, execucaoPercentual, variancaPorCategoria });
});

// GET /api/bi/fornecedores — score de SLA por fornecedor
router.get("/fornecedores", (req, res) => {
  res.json(req.tenantData.fornecedores);
});

// GET /api/bi/vindas-filtradas?artistaId=&dataInicio=&dataFim=
// Endpoint central dos Filtros Temporais Dinâmicos (Plano de Projeto, secção 8.1)
router.get("/vindas-filtradas", (req, res) => {
  const vindas = filtrarVindas(req.tenantData, req.query);
  res.json(vindas);
});

// GET /api/bi/historico-artista/:artistaId — evolução de custo e
// pontualidade do mesmo artista ao longo de várias vindas (secção 6.4 / 8.2)
router.get("/historico-artista/:artistaId", (req, res) => {
  const artistaId = Number(req.params.artistaId);
  const artista = req.tenantData.artistas.find((a) => a.id === artistaId);
  if (!artista) return res.status(404).json({ error: "artista_nao_encontrado" });

  const vindas = req.tenantData.vindas
    .filter((v) => v.artistaId === artistaId)
    .sort((a, b) => new Date(a.dataShow) - new Date(b.dataShow));

  res.json({
    artista,
    evolucao: vindas.map((v) => ({
      evento: v.eventoNome,
      data: v.dataShow,
      orcamento: v.orcamentoAlocado || 0,
      custoReal: v.custoReal || 0,
      statusVisto: v.statusVisto,
    })),
  });
});

// GET /api/bi/eventos-filtrados?tipoEvento=&dataInicio=&dataFim=&recursoId=
// Estrutura de Filtros SQL Combinados (Plano de Projeto, secção 9.4).
// tenant_id é sempre obrigatório e vem do middleware (req.tenantData) —
// nunca de um parâmetro livre. Os demais filtros são opcionais e
// combináveis entre si. Devolve o total gasto e a taxa de conformidade
// dos checklists do período filtrado.
router.get("/eventos-filtrados", (req, res) => {
  const { tipoEvento, dataInicio, dataFim, recursoId, integranteId } = req.query;
  let eventos = req.tenantData.eventos;

  if (tipoEvento) eventos = eventos.filter((e) => e.tipoEvento === tipoEvento);
  if (dataInicio) eventos = eventos.filter((e) => e.dataInicio && e.dataInicio >= dataInicio);
  if (dataFim) eventos = eventos.filter((e) => e.dataInicio && e.dataInicio <= dataFim);

  // Filtro por recurso: só mantém eventos cujo checklist inclui aquele recurso
  if (recursoId) {
    const eventosComRecurso = new Set(
      req.tenantData.checklistEventoRecursos
        .filter((c) => c.recursoId === Number(recursoId))
        .map((c) => c.eventoId)
    );
    eventos = eventos.filter((e) => eventosComRecurso.has(e.id));
  }

  // Filtro por integrante: só mantém eventos onde esse integrante participou
  if (integranteId) {
    const eventosComIntegrante = new Set(
      (req.tenantData.eventoIntegrantes || [])
        .filter((ei) => ei.integranteId === Number(integranteId))
        .map((ei) => ei.eventoId)
    );
    eventos = eventos.filter((e) => eventosComIntegrante.has(e.id));
  }

  const eventosComMetrica = eventos.map((e) => {
    const checklist = req.tenantData.checklistEventoRecursos.filter((c) => c.eventoId === e.id);
    return {
      ...e,
      totalGasto: e.custoRealTotal || 0,
      taxaConformidadeChecklist: taxaConformidadeChecklist(checklist),
      totalItensChecklist: checklist.length,
    };
  });

  const totalGastoPeriodo = eventosComMetrica.reduce((s, e) => s + e.totalGasto, 0);
  const taxasValidas = eventosComMetrica.map((e) => e.taxaConformidadeChecklist).filter((t) => t !== null);
  const taxaConformidadeMedia = taxasValidas.length
    ? Math.round(taxasValidas.reduce((s, t) => s + t, 0) / taxasValidas.length)
    : null;

  res.json({
    filtros: { tipoEvento: tipoEvento || null, dataInicio: dataInicio || null, dataFim: dataFim || null, recursoId: recursoId ? Number(recursoId) : null },
    totalEventos: eventosComMetrica.length,
    totalGastoPeriodo,
    taxaConformidadeMedia,
    eventos: eventosComMetrica,
  });
});

// ============================================================
// Dashboard 1 — BI Financeiro & Consórcios
// ============================================================

// GET /api/bi/parcerias?eventoId=&integranteId= — margem/split por empresa parceira
router.get("/parcerias", (req, res) => {
  res.json(calcularMargemParceiros(req.tenantData, req.query));
});

// GET /api/bi/parcerias/:eventoId — parceiros de um evento específico (para gestão de submissão)
router.get("/parcerias/:eventoId", (req, res) => {
  const eventoId = Number(req.params.eventoId);
  const lista = (req.tenantData.eventoParceiros || []).filter((p) => p.eventoId === eventoId);
  res.json(lista);
});

// PATCH /api/bi/parcerias/item/:id — marca relatório de despesas do parceiro como submetido
router.patch("/parcerias/item/:id", (req, res) => {
  const item = (req.tenantData.eventoParceiros || []).find((p) => p.id === Number(req.params.id));
  if (!item) return res.status(404).json({ error: "parceiro_nao_encontrado" });
  const { relatorioSubmetido, percentualSplit } = req.body;
  if (relatorioSubmetido !== undefined) {
    item.relatorioSubmetido = !!relatorioSubmetido;
    item.submetidoEm = item.relatorioSubmetido ? new Date().toISOString() : null;
  }
  if (percentualSplit !== undefined) item.percentualSplit = Number(percentualSplit);
  res.json(item);
});

// ============================================================
// Dashboard 2 — BI de Infraestrutura & Hotéis
// ============================================================

// GET /api/bi/hoteis?eventoId=&integranteId= — matriz de eficiência de alojamento
router.get("/hoteis", (req, res) => {
  res.json(calcularMatrizHoteis(req.tenantData, req.query));
});

// GET /api/bi/inventario — taxa de ocupação de stock e fiabilidade/danos
router.get("/inventario", (req, res) => {
  res.json(calcularInventario(req.tenantData));
});

// GET /api/bi/compras-material?eventoId= — histórico de compras feitas
// dentro da gestão de recursos de eventos (quanto se gastou, em quê, para
// qual evento) — o "outro lugar" onde essa informação fica visível mesmo
// depois de o material comprado já ter sido reutilizado noutros eventos.
router.get("/compras-material", (req, res) => {
  res.json(calcularComprasMaterial(req.tenantData, req.query));
});

// ============================================================
// Dashboard 3 — BI de Performance
// ============================================================

// GET /api/bi/artistas-roi?artistaId= — assiduidade, frequência e custo logístico médio
router.get("/artistas-roi", (req, res) => {
  res.json(calcularRoiArtistas(req.tenantData, req.query));
});

// GET /api/bi/gargalos — atrasos médios de recolha e antecedência de planeamento
router.get("/gargalos", (req, res) => {
  res.json(calcularGargalos(req.tenantData));
});

// GET /api/bi/export/excel?artistaId=&dataInicio=&dataFim=
router.get("/export/excel", limitarExportacao, async (req, res) => {
  try {
    const { artistaId, dataInicio, dataFim } = req.query;
    const vindas = filtrarVindas(req.tenantData, req.query);
    const filtros = { artistaNome: nomeArtistaFiltro(req.tenantData, artistaId), dataInicio, dataFim };

    const buffer = await gerarExcelRelatorio({
      vindas,
      custos: req.tenantData.custos,
      fornecedores: req.tenantData.fornecedores,
      filtros,
    });

    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", `attachment; filename="sgbile-relatorio-${Date.now()}.xlsx"`);
    res.send(buffer);
  } catch (err) {
    console.error("Erro ao gerar Excel:", err);
    res.status(500).json({ error: "erro_geracao_excel", message: err.message });
  }
});

// GET /api/bi/export/pdf?artistaId=&dataInicio=&dataFim=
router.get("/export/pdf", limitarExportacao, async (req, res) => {
  try {
    const { artistaId, dataInicio, dataFim } = req.query;
    const vindas = filtrarVindas(req.tenantData, req.query);
    const filtros = { artistaNome: nomeArtistaFiltro(req.tenantData, artistaId), dataInicio, dataFim };

    const buffer = await gerarPdfExecutivo({
      tenant: req.tenantData.tenant,
      vindas,
      custos: req.tenantData.custos,
      fornecedores: req.tenantData.fornecedores,
      filtros,
    });

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="sgbile-relatorio-executivo-${Date.now()}.pdf"`);
    res.send(buffer);
  } catch (err) {
    console.error("Erro ao gerar PDF executivo:", err);
    res.status(500).json({ error: "erro_geracao_pdf", message: err.message });
  }
});

export default router;
