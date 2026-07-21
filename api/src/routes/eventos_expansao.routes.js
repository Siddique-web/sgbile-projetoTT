import { Router } from "express";
import { requireRole } from "../middleware/auth.js";
import {
  calcularResumoFinanceiroEvento,
  calcularEstatisticasVisaoGeral,
  gerarCronogramaEvento,
  montarPacoteRelatorioEvento,
} from "../services/eventoInteligencia.service.js";
import {
  calcularCustoRecurso,
  calcularCustoIntegrante,
} from "../services/custoCalculadora.service.js";
import {
  gerarExcelInteligenciaEventos,
  gerarExcelEventoUnico,
  gerarPdfInteligenciaEventos,
  gerarPdfEventoUnico,
} from "../services/eventoRelatorio.service.js";
import {
  getTemplateMateriais,
  getTemplateIntegrantes,
} from "../data/tiposEventoCatalogo.js";
import { verificarConflitoEvento } from "../services/alocacaoDupla.service.js";
import { sincronizarEstadosEventos } from "../services/eventoEstado.service.js";
import { getFuncaoMotorista } from "../data/tiposEventoCatalogo.js";
import {
  gerarExcelCronograma,
  gerarPdfCronograma,
} from "../services/eventoRelatorio.service.js";

const router = Router();

function nextId(arr) {
  return arr.length ? Math.max(...arr.map((x) => x.id)) + 1 : 1;
}

function getEvento(tenantData, eventoId) {
  return tenantData.eventos.find((e) => e.id === Number(eventoId));
}

function registarNoCatalogo(tenantData, { nomeItem, categoria, recursoId }) {
  if (recursoId) return Number(recursoId);
  if (!nomeItem?.trim()) return null;
  const cat = tenantData.recursosFerramentas || (tenantData.recursosFerramentas = []);
  const existente = cat.find((r) => r.nomeItem.toLowerCase() === nomeItem.trim().toLowerCase());
  if (existente) return existente.id;
  const novo = {
    id: nextId(cat),
    nomeItem: nomeItem.trim(),
    categoria: categoria || "Geral",
    stockDisponivel: 0,
  };
  cat.push(novo);
  return novo.id;
}

// Igual a registarNoCatalogo, mas para uma AQUISIÇÃO real: se o material já
// existe no catálogo, reforça o stock disponível (a empresa passa a ter
// mais unidades reutilizáveis); se não existe, cria-o já com o stock
// comprado. Devolve o recurso do catálogo (não apenas o id) para a rota
// poder devolver o objeto atualizado ao frontend.
function registarCompraNoCatalogo(tenantData, { nomeItem, categoria, quantidade }) {
  const cat = tenantData.recursosFerramentas || (tenantData.recursosFerramentas = []);
  const existente = cat.find((r) => r.nomeItem.trim().toLowerCase() === nomeItem.trim().toLowerCase());
  if (existente) {
    existente.stockDisponivel = (Number(existente.stockDisponivel) || 0) + quantidade;
    if (categoria && !existente.categoria) existente.categoria = categoria;
    return existente;
  }
  const novo = {
    id: nextId(cat),
    nomeItem: nomeItem.trim(),
    categoria: categoria || "Geral",
    stockDisponivel: quantidade,
  };
  cat.push(novo);
  return novo;
}

function montarRecursoAlocado(eventoId, item, lista, tenantData) {
  const { nomeItem, categoria, tipoPropriedade, custoAluguer, orcamentoUnitario, unidadeCobranca,
    tempoAluguerHoras, tempoAluguerDias, quantidadeNecessaria, dataEntregaPrevista, recursoId } = item;

  if (!nomeItem && !recursoId) return null;

  const rid = registarNoCatalogo(tenantData, { nomeItem, categoria, recursoId });
  const tipo = tipoPropriedade === "ALUGADO" ? "ALUGADO" : "PROPRIO";
  const catalogo = rid ? tenantData.recursosFerramentas.find((r) => r.id === rid) : null;
  const unit = tipo === "ALUGADO" ? Number(orcamentoUnitario ?? custoAluguer) || 0 : 0;
  const unidade = unidadeCobranca || "UNIDADE";
  const dias = tempoAluguerDias != null ? Number(tempoAluguerDias) : null;
  const horas = tempoAluguerHoras != null
    ? Number(tempoAluguerHoras)
    : (dias ? dias * 24 : null);

  return {
    id: nextId(lista),
    eventoId,
    recursoId: rid,
    nomeItem: nomeItem || catalogo?.nomeItem || "Item",
    categoria: categoria || catalogo?.categoria || "Geral",
    tipoPropriedade: tipo,
    orcamentoUnitario: unit,
    custoAluguer: unit,
    unidadeCobranca: unidade,
    tempoAluguerDias: dias,
    tempoAluguerHoras: horas,
    quantidadeNecessaria: Number(quantidadeNecessaria) || 1,
    quantidadeEntregue: 0,
    confirmadoRecebimento: false,
    dataEntregaPrevista: dataEntregaPrevista || null,
    statusSemaforo: "pendente",
    criadoEm: new Date().toISOString(),
  };
}

// GET /api/eventos/estatisticas/visao-geral?eventoId= — KPIs agregados para dashboard
router.get("/estatisticas/visao-geral", (req, res) => {
  sincronizarEstadosEventos(req.tenantData);
  res.json(calcularEstatisticasVisaoGeral(req.tenantData, req.query));
});

// GET /api/eventos/export/inteligencia/excel — relatório BI global
router.get("/export/inteligencia/excel", async (req, res) => {
  try {
    const buffer = await gerarExcelInteligenciaEventos(req.tenantData);
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", 'attachment; filename="sgbile-inteligencia-eventos.xlsx"');
    res.send(buffer);
  } catch (err) {
    res.status(500).json({ error: "export_falhou", message: err.message });
  }
});

// GET /api/eventos/export/inteligencia/pdf
router.get("/export/inteligencia/pdf", async (req, res) => {
  try {
    const buffer = await gerarPdfInteligenciaEventos(req.tenantData);
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", 'attachment; filename="sgbile-inteligencia-eventos.pdf"');
    res.send(buffer);
  } catch (err) {
    res.status(500).json({ error: "export_falhou", message: err.message });
  }
});

// GET /api/eventos/templates/:tipoEvento — materiais e integrantes sugeridos
router.get("/templates/:tipoEvento", (req, res) => {
  const custom = req.tenantData.catalogoPersonalizacao?.itensTemplateCustom || [];
  res.json({
    tipoEvento: req.params.tipoEvento,
    materiais: getTemplateMateriais(req.params.tipoEvento, custom),
    integrantes: getTemplateIntegrantes(req.params.tipoEvento),
  });
});

// GET /api/eventos/:eventoId/export/excel
router.get("/:eventoId/export/excel", async (req, res) => {
  const pacote = montarPacoteRelatorioEvento(req.tenantData, Number(req.params.eventoId));
  if (!pacote) return res.status(404).json({ error: "evento_nao_encontrado" });
  try {
    const buffer = await gerarExcelEventoUnico(pacote);
    const slug = pacote.evento.nome.replace(/[^\w\-]+/g, "_").slice(0, 40);
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", `attachment; filename="sgbile-evento-${slug}.xlsx"`);
    res.send(buffer);
  } catch (err) {
    res.status(500).json({ error: "export_falhou", message: err.message });
  }
});

// GET /api/eventos/:eventoId/export/pdf
router.get("/:eventoId/export/pdf", async (req, res) => {
  const pacote = montarPacoteRelatorioEvento(req.tenantData, Number(req.params.eventoId));
  if (!pacote) return res.status(404).json({ error: "evento_nao_encontrado" });
  try {
    const buffer = await gerarPdfEventoUnico(pacote);
    const slug = pacote.evento.nome.replace(/[^\w\-]+/g, "_").slice(0, 40);
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="sgbile-evento-${slug}.pdf"`);
    res.send(buffer);
  } catch (err) {
    res.status(500).json({ error: "export_falhou", message: err.message });
  }
});

// POST /api/eventos/:eventoId/aplicar-template — pré-popula materiais do tipo de evento
router.post("/:eventoId/aplicar-template", (req, res) => {
  const evento = getEvento(req.tenantData, req.params.eventoId);
  if (!evento) return res.status(404).json({ error: "evento_nao_encontrado" });

  const custom = req.tenantData.catalogoPersonalizacao?.itensTemplateCustom || [];
  const templates = getTemplateMateriais(evento.tipoEvento, custom);
  const lista = req.tenantData.eventoRecursosAlocados || (req.tenantData.eventoRecursosAlocados = []);
  const existentes = new Set(lista.filter((r) => r.eventoId === evento.id).map((r) => r.nomeItem.toLowerCase()));

  const criados = [];
  for (const tpl of templates) {
    if (existentes.has(tpl.nomeItem.toLowerCase())) continue;
    const item = montarRecursoAlocado(evento.id, {
      nomeItem: tpl.nomeItem,
      categoria: tpl.categoria,
      tipoPropriedade: tpl.tipoPropriedade,
      orcamentoUnitario: tpl.custoAluguerSugerido,
      unidadeCobranca: tpl.unidadeCobranca,
      tempoAluguerDias: tpl.tempoAluguerDias,
      tempoAluguerHoras: tpl.tempoAluguerHoras,
      quantidadeNecessaria: tpl.quantidadeNecessaria || 1,
    }, lista, req.tenantData);
    if (item) {
      lista.push(item);
      criados.push(item);
    }
  }

  res.status(201).json({
    criados,
    total: criados.length,
    totalAluguerAcumulado: criados.reduce((s, r) => s + calcularCustoRecurso(r), 0),
  });
});
router.get("/:eventoId/resumo-financeiro", (req, res) => {
  const evento = getEvento(req.tenantData, req.params.eventoId);
  if (!evento) return res.status(404).json({ error: "evento_nao_encontrado" });

  const recursos = (req.tenantData.eventoRecursosAlocados || []).filter((r) => r.eventoId === evento.id);
  const integrantes = (req.tenantData.eventoIntegrantes || []).filter((i) => i.eventoId === evento.id);
  const vindas = (req.tenantData.vindas || []).filter((v) => v.eventoId === evento.id);

  res.json({
    evento: { id: evento.id, nome: evento.nome, tipoEvento: evento.tipoEvento },
    recursos,
    integrantes: integrantes.map((ei) => ({
      ...ei,
      integrante: (req.tenantData.integrantes || []).find((i) => i.id === ei.integranteId),
      comitiva: req.tenantData.comitivas.find((c) => c.id === ei.comitivaId) || null,
    })),
    motoristas: (req.tenantData.eventoMotoristasAlocacao || [])
      .filter((m) => m.eventoId === evento.id)
      .map((m) => ({
        ...m,
        motorista: req.tenantData.motoristas.find((x) => x.id === m.motoristaId),
      })),
    financeiro: calcularResumoFinanceiroEvento(evento, { recursos, integrantes, vindas }),
  });
});

// GET /api/eventos/:eventoId/cronograma
router.get("/:eventoId/cronograma", (req, res) => {
  const result = gerarCronogramaEvento(req.tenantData, Number(req.params.eventoId));
  if (!result) return res.status(404).json({ error: "evento_nao_encontrado" });
  res.json(result);
});

// GET /api/eventos/:eventoId/cronograma/export/excel
router.get("/:eventoId/cronograma/export/excel", async (req, res) => {
  const result = gerarCronogramaEvento(req.tenantData, Number(req.params.eventoId));
  if (!result) return res.status(404).json({ error: "evento_nao_encontrado" });
  try {
    const buffer = await gerarExcelCronograma(result);
    const slug = result.evento.nome.replace(/[^\w\-]+/g, "_").slice(0, 40);
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", `attachment; filename="cronograma-${slug}.xlsx"`);
    res.send(buffer);
  } catch (err) {
    res.status(500).json({ error: "export_falhou", message: err.message });
  }
});

// GET /api/eventos/:eventoId/cronograma/export/pdf
router.get("/:eventoId/cronograma/export/pdf", async (req, res) => {
  const result = gerarCronogramaEvento(req.tenantData, Number(req.params.eventoId));
  if (!result) return res.status(404).json({ error: "evento_nao_encontrado" });
  try {
    const buffer = await gerarPdfCronograma(result);
    const slug = result.evento.nome.replace(/[^\w\-]+/g, "_").slice(0, 40);
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="cronograma-${slug}.pdf"`);
    res.send(buffer);
  } catch (err) {
    res.status(500).json({ error: "export_falhou", message: err.message });
  }
});

// GET /api/eventos/:eventoId/comitivas — comitivas vinculadas ao evento
router.get("/:eventoId/comitivas", (req, res) => {
  const eventoId = Number(req.params.eventoId);
  const evento = getEvento(req.tenantData, eventoId);
  if (!evento) return res.status(404).json({ error: "evento_nao_encontrado" });

  const comitivaIds = new Set(
    (req.tenantData.eventoIntegrantes || [])
      .filter((i) => i.eventoId === eventoId && i.comitivaId)
      .map((i) => i.comitivaId)
  );
  (req.tenantData.comitivas || []).forEach((c) => {
    if (c.eventoId === eventoId) comitivaIds.add(c.id);
  });

  const lista = (req.tenantData.comitivas || []).filter((c) => comitivaIds.has(c.id));
  res.json(lista);
});

// GET /api/eventos/:eventoId/recursos-alocados
router.get("/:eventoId/recursos-alocados", (req, res) => {
  const evento = getEvento(req.tenantData, req.params.eventoId);
  if (!evento) return res.status(404).json({ error: "evento_nao_encontrado" });
  const recursos = (req.tenantData.eventoRecursosAlocados || []).filter((r) => r.eventoId === evento.id);
  res.json(recursos);
});

// POST /api/eventos/:eventoId/recursos — insere um ou vários materiais
router.post("/:eventoId/recursos", (req, res) => {
  const evento = getEvento(req.tenantData, req.params.eventoId);
  if (!evento) return res.status(404).json({ error: "evento_nao_encontrado" });

  const lista = req.tenantData.eventoRecursosAlocados || (req.tenantData.eventoRecursosAlocados = []);
  const itens = Array.isArray(req.body) ? req.body : [req.body];
  const criados = [];

  for (const item of itens) {
    const conflitos = verificarConflitoEvento(req.tenantData, evento.id, {
      recursoId: item.recursoId,
    });
    if (conflitos) {
      return res.status(409).json({ error: "alocacao_dupla", conflitos });
    }
    const criado = montarRecursoAlocado(evento.id, item, lista, req.tenantData);
    if (!criado) {
      return res.status(400).json({ error: "payload_invalido", message: "nomeItem ou recursoId obrigatório" });
    }
    lista.push(criado);
    criados.push(criado);
  }

  const totalAluguer = criados.reduce((s, r) => s + calcularCustoRecurso(r), 0);
  res.status(201).json({ criados, totalAluguerEventoAcumulado: totalAluguer });
});

// POST /api/eventos/:eventoId/recursos/comprar — regista a COMPRA de um
// material que não existe (ou não há em quantidade suficiente) para este
// evento. Ao contrário do aluguer (custo recorrente por evento) ou do
// "próprio" (já existia, custo zero), aqui a empresa gasta um valor real
// AGORA para adquirir o material — que passa a ficar registado
// permanentemente no catálogo (com o stock reforçado) para poder ser
// reaproveitado em qualquer evento futuro sem nova compra.
router.post("/:eventoId/recursos/comprar", (req, res) => {
  const evento = getEvento(req.tenantData, req.params.eventoId);
  if (!evento) return res.status(404).json({ error: "evento_nao_encontrado" });

  const { nomeItem, categoria, quantidade, valorCompra, fornecedor } = req.body;
  if (!nomeItem?.trim()) {
    return res.status(400).json({ error: "payload_invalido", message: "nomeItem é obrigatório" });
  }
  const qtd = Number(quantidade) || 1;
  const valor = Number(valorCompra);
  if (!Number.isFinite(valor) || valor < 0) {
    return res.status(400).json({ error: "payload_invalido", message: "valorCompra deve ser um número válido (o quanto foi gasto na compra)" });
  }

  // 1) Regista/reforça o material no catálogo permanente — fica disponível
  //    para qualquer evento a partir de agora, não só para este.
  const recurso = registarCompraNoCatalogo(req.tenantData, { nomeItem, categoria, quantidade: qtd });

  // 2) Guarda a "prova de compra" — consultável noutro lugar (BI > Infraestrutura)
  //    mesmo depois de o material já ter sido usado em vários outros eventos.
  const compras = req.tenantData.comprasMaterial || (req.tenantData.comprasMaterial = []);
  const compra = {
    id: nextId(compras),
    eventoId: evento.id,
    recursoId: recurso.id,
    nomeItem: recurso.nomeItem,
    categoria: recurso.categoria,
    quantidade: qtd,
    valorCompra: valor,
    valorUnitario: qtd ? Math.round((valor / qtd) * 100) / 100 : valor,
    fornecedor: fornecedor?.trim() || null,
    registadoPor: req.userId ?? null,
    dataCompra: new Date().toISOString(),
  };
  compras.push(compra);

  // 3) Aloca o material comprado a ESTE evento — já entregue/confirmado,
  //    pois a empresa acabou de adquiri-lo diretamente (não depende de
  //    fornecedor externo). Fica marcado como "PROPRIO" porque, a partir
  //    daqui, o material é da empresa — só a origem (compra) e o custo de
  //    aquisição ficam guardados para efeitos de histórico/BI.
  const lista = req.tenantData.eventoRecursosAlocados || (req.tenantData.eventoRecursosAlocados = []);
  const alocacao = {
    id: nextId(lista),
    eventoId: evento.id,
    recursoId: recurso.id,
    nomeItem: recurso.nomeItem,
    categoria: recurso.categoria,
    tipoPropriedade: "PROPRIO",
    origemAquisicao: "compra",
    custoAquisicao: valor,
    orcamentoUnitario: 0,
    custoAluguer: 0,
    unidadeCobranca: "UNIDADE",
    tempoAluguerDias: null,
    tempoAluguerHoras: null,
    quantidadeNecessaria: qtd,
    quantidadeEntregue: qtd,
    confirmadoRecebimento: true,
    dataEntregaPrevista: new Date().toISOString(),
    statusSemaforo: "verde",
    criadoEm: new Date().toISOString(),
  };
  lista.push(alocacao);

  res.status(201).json({ alocacao, recurso, compra });
});

// PUT /api/eventos/recursos/confirmar-recebimento/:alocacaoId
router.put("/recursos/confirmar-recebimento/:alocacaoId", (req, res) => {
  const item = (req.tenantData.eventoRecursosAlocados || []).find((r) => r.id === Number(req.params.alocacaoId));
  if (!item) return res.status(404).json({ error: "alocacao_nao_encontrada" });

  const { confirmadoRecebimento, quantidadeEntregue, tempoAluguerHoras, tempoAluguerDias } = req.body;
  item.confirmadoRecebimento = confirmadoRecebimento !== false;
  if (quantidadeEntregue !== undefined) {
    item.quantidadeEntregue = Number(quantidadeEntregue);
    const pct = item.quantidadeNecessaria ? item.quantidadeEntregue / item.quantidadeNecessaria : 0;
    item.statusSemaforo = pct >= 1 ? "verde" : pct > 0 ? "amarelo" : "pendente";
  }
  if (item.tipoPropriedade === "ALUGADO") {
    if (tempoAluguerHoras !== undefined) item.tempoAluguerHoras = Number(tempoAluguerHoras);
    if (tempoAluguerDias !== undefined) item.tempoAluguerDias = Number(tempoAluguerDias);
  }
  res.json(item);
});

// PATCH /api/eventos/recursos/:alocacaoId
router.patch("/recursos/:alocacaoId", (req, res) => {
  const item = (req.tenantData.eventoRecursosAlocados || []).find((r) => r.id === Number(req.params.alocacaoId));
  if (!item) return res.status(404).json({ error: "alocacao_nao_encontrada" });

  const { tipoPropriedade, custoAluguer, orcamentoUnitario, unidadeCobranca, tempoAluguerHoras, tempoAluguerDias } = req.body;
  if (tipoPropriedade) {
    item.tipoPropriedade = tipoPropriedade;
    if (tipoPropriedade === "PROPRIO") {
      item.custoAluguer = 0;
      item.orcamentoUnitario = 0;
      item.tempoAluguerHoras = null;
      item.tempoAluguerDias = null;
    }
  }
  if (item.tipoPropriedade === "ALUGADO") {
    if (orcamentoUnitario !== undefined) {
      item.orcamentoUnitario = Number(orcamentoUnitario);
      item.custoAluguer = item.orcamentoUnitario;
    } else if (custoAluguer !== undefined) {
      item.custoAluguer = Number(custoAluguer);
      item.orcamentoUnitario = item.custoAluguer;
    }
    if (unidadeCobranca) item.unidadeCobranca = unidadeCobranca;
    if (tempoAluguerHoras !== undefined) item.tempoAluguerHoras = Number(tempoAluguerHoras);
    if (tempoAluguerDias !== undefined) item.tempoAluguerDias = Number(tempoAluguerDias);
  }
  Object.assign(item, req.body, { id: item.id, eventoId: item.eventoId });
  res.json(item);
});

// GET /api/eventos/:eventoId/integrantes
router.get("/:eventoId/integrantes", (req, res) => {
  const evento = getEvento(req.tenantData, req.params.eventoId);
  if (!evento) return res.status(404).json({ error: "evento_nao_encontrado" });

  const lista = (req.tenantData.eventoIntegrantes || [])
    .filter((i) => i.eventoId === evento.id)
    .map((ei) => ({
      ...ei,
      integrante: (req.tenantData.integrantes || []).find((x) => x.id === ei.integranteId),
      comitiva: req.tenantData.comitivas.find((c) => c.id === ei.comitivaId) || null,
    }));
  res.json(lista);
});

// POST /api/eventos/:eventoId/integrantes
router.post("/:eventoId/integrantes", (req, res) => {
  const evento = getEvento(req.tenantData, req.params.eventoId);
  if (!evento) return res.status(404).json({ error: "evento_nao_encontrado" });

  const {
    integranteId, funcaoNoEvento, tipoContrato, valorAReceber, valorUnitario,
    modalidadeRemuneracao, tempoHoras, tempoDias, comitivaId, descricaoTrabalho,
  } = req.body;
  if (!integranteId) {
    return res.status(400).json({ error: "payload_invalido", message: "integranteId obrigatório" });
  }

  const integrante = (req.tenantData.integrantes || []).find((i) => i.id === Number(integranteId));
  if (!integrante) return res.status(404).json({ error: "integrante_nao_encontrado" });

  const conflitos = verificarConflitoEvento(req.tenantData, evento.id, {
    integranteId: Number(integranteId),
    comitivaId: comitivaId ? Number(comitivaId) : null,
  });
  if (conflitos) {
    return res.status(409).json({ error: "alocacao_dupla", conflitos });
  }

  const modalidade = modalidadeRemuneracao
    || (tipoContrato === "FUNCIONARIO" ? "CACHEFIXO" : "CACHEFIXO");
  const valorUnit = Number(valorUnitario ?? valorAReceber) || 0;

  const lista = req.tenantData.eventoIntegrantes || (req.tenantData.eventoIntegrantes = []);
  const base = {
    modalidadeRemuneracao: modalidade,
    valorUnitario: valorUnit,
    tempoHoras: tempoHoras != null ? Number(tempoHoras) : null,
    tempoDias: tempoDias != null ? Number(tempoDias) : null,
  };
  const novo = {
    id: nextId(lista),
    eventoId: evento.id,
    integranteId: Number(integranteId),
    funcaoNoEvento: funcaoNoEvento || integrante.tipoIntegrante,
    tipoContrato: tipoContrato === "FUNCIONARIO" ? "FUNCIONARIO" : "TEMPORARIO",
    ...base,
    valorAReceber: calcularCustoIntegrante(base),
    comitivaId: comitivaId ? Number(comitivaId) : null,
    descricaoTrabalho: descricaoTrabalho || "",
    criadoEm: new Date().toISOString(),
  };
  lista.push(novo);
  res.status(201).json({ ...novo, integrante, comitiva: req.tenantData.comitivas.find((c) => c.id === novo.comitivaId) || null });
});

// DELETE /api/eventos/:eventoId/integrantes/:alocacaoId
router.delete("/:eventoId/integrantes/:alocacaoId", requireRole("admin", "coordenador"), (req, res) => {
  const lista = req.tenantData.eventoIntegrantes || [];
  const idx = lista.findIndex((i) => i.id === Number(req.params.alocacaoId) && i.eventoId === Number(req.params.eventoId));
  if (idx === -1) return res.status(404).json({ error: "alocacao_nao_encontrada" });
  const [removido] = lista.splice(idx, 1);
  res.json(removido);
});

// GET /api/eventos/:eventoId/motoristas
router.get("/:eventoId/motoristas", (req, res) => {
  const evento = getEvento(req.tenantData, req.params.eventoId);
  if (!evento) return res.status(404).json({ error: "evento_nao_encontrado" });

  const lista = (req.tenantData.eventoMotoristasAlocacao || [])
    .filter((m) => m.eventoId === evento.id)
    .map((m) => ({
      ...m,
      motorista: req.tenantData.motoristas.find((x) => x.id === m.motoristaId),
      funcaoInfo: getFuncaoMotorista(m.funcao),
      beneficiario:
        req.tenantData.artistas?.find((a) => a.id === m.artistaId)
        || req.tenantData.integrantes?.find((i) => i.id === m.integranteId)
        || null,
    }));
  res.json(lista);
});

// POST /api/eventos/:eventoId/motoristas — associa um motorista ao evento,
// especificando a função exata que vai desempenhar (ex: Aeroporto → Hotel)
// e, opcionalmente, o artista/integrante que está a transportar. Esta
// alocação alimenta o cronograma, os relatórios e os alertas de atraso.
router.post("/:eventoId/motoristas", (req, res) => {
  const evento = getEvento(req.tenantData, req.params.eventoId);
  if (!evento) return res.status(404).json({ error: "evento_nao_encontrado" });

  const {
    motoristaId, funcao, artistaId, integranteId, marca, modelo, cor, matricula,
    horaRecolha, localRecolha, observacoes,
  } = req.body;
  if (!motoristaId) {
    return res.status(400).json({ error: "payload_invalido", message: "motoristaId obrigatório" });
  }

  const motorista = req.tenantData.motoristas.find((m) => m.id === Number(motoristaId));
  if (!motorista) return res.status(404).json({ error: "motorista_nao_encontrado" });

  const conflitos = verificarConflitoEvento(req.tenantData, evento.id, {
    motoristaId: Number(motoristaId),
  });
  if (conflitos) {
    return res.status(409).json({ error: "alocacao_dupla", conflitos });
  }

  const lista = req.tenantData.eventoMotoristasAlocacao || (req.tenantData.eventoMotoristasAlocacao = []);
  const novo = {
    id: nextId(lista),
    eventoId: evento.id,
    motoristaId: Number(motoristaId),
    funcao: getFuncaoMotorista(funcao) ? funcao : "OUTRO",
    artistaId: artistaId ? Number(artistaId) : null,
    integranteId: integranteId ? Number(integranteId) : null,
    marca: marca || "",
    modelo: modelo || "",
    cor: cor || "",
    matricula: matricula || motorista.veiculoPadrao || "",
    horaRecolha: horaRecolha || null,
    horaChegadaReal: null,
    statusViagem: "aguardando",
    localRecolha: localRecolha || "",
    observacoes: observacoes || "",
    criadoEm: new Date().toISOString(),
  };
  lista.push(novo);
  res.status(201).json({ ...novo, motorista, funcaoInfo: getFuncaoMotorista(novo.funcao) });
});

// PATCH /api/eventos/:eventoId/motoristas/:alocacaoId/status — atualiza o
// status da viagem em tempo real (usado pela PWA de motoristas na rua).
// Alimenta o cálculo de gargalos/atrasos no BI de Performance.
router.patch("/:eventoId/motoristas/:alocacaoId/status", (req, res) => {
  const item = (req.tenantData.eventoMotoristasAlocacao || []).find(
    (m) => m.id === Number(req.params.alocacaoId) && m.eventoId === Number(req.params.eventoId)
  );
  if (!item) return res.status(404).json({ error: "alocacao_nao_encontrada" });

  const { statusViagem, horaChegadaReal } = req.body;
  const validos = ["aguardando", "em_rota", "concluido", "atrasado"];
  if (statusViagem && !validos.includes(statusViagem)) {
    return res.status(400).json({ error: "estado_invalido", validos });
  }
  if (statusViagem) item.statusViagem = statusViagem;
  if (horaChegadaReal) item.horaChegadaReal = horaChegadaReal;
  else if (statusViagem === "concluido" && !item.horaChegadaReal) item.horaChegadaReal = new Date().toISOString();

  res.json(item);
});

// DELETE /api/eventos/:eventoId/motoristas/:alocacaoId
router.delete("/:eventoId/motoristas/:alocacaoId", requireRole("admin", "coordenador"), (req, res) => {
  const lista = req.tenantData.eventoMotoristasAlocacao || [];
  const idx = lista.findIndex((m) => m.id === Number(req.params.alocacaoId) && m.eventoId === Number(req.params.eventoId));
  if (idx === -1) return res.status(404).json({ error: "alocacao_nao_encontrada" });
  const [removido] = lista.splice(idx, 1);
  res.json(removido);
});

export default router;
