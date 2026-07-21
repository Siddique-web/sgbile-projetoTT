import { Router } from "express";
import { mergeTiposComPersonalizacao } from "../data/tiposEventoCatalogo.js";
import { sincronizarEstadosEventos } from "../services/eventoEstado.service.js";
import { validate, schemas } from "../middleware/validate.js";

const router = Router();

function nextId(arr) {
  return arr.length ? Math.max(...arr.map((x) => x.id)) + 1 : 1;
}

function tipoEventoInfo(tipoEvento, tenantData) {
  return mergeTiposComPersonalizacao(tenantData).find((t) => t.valor === tipoEvento) || null;
}

// GET /api/eventos/tipos — catálogo de tipos de evento suportados (Motor de Modelos)
router.get("/tipos", (req, res) => {
  res.json(mergeTiposComPersonalizacao(req.tenantData));
});

// GET /api/eventos?tipoEvento=&dataInicio=&dataFim=
router.get("/", (req, res) => {
  sincronizarEstadosEventos(req.tenantData);
  const { tipoEvento, dataInicio, dataFim } = req.query;
  let eventos = req.tenantData.eventos;

  if (tipoEvento) eventos = eventos.filter((e) => e.tipoEvento === tipoEvento);
  if (dataInicio) eventos = eventos.filter((e) => e.dataInicio >= dataInicio);
  if (dataFim) eventos = eventos.filter((e) => e.dataInicio <= dataFim);

  const enriquecidos = eventos.map((e) => ({ ...e, tipoEventoInfo: tipoEventoInfo(e.tipoEvento, req.tenantData) }));
  res.json(enriquecidos);
});

// GET /api/eventos/:id — detalhe do evento + checklist de recursos já atribuídos
router.get("/:id", (req, res) => {
  const evento = req.tenantData.eventos.find((e) => e.id === Number(req.params.id));
  if (!evento) return res.status(404).json({ error: "evento_nao_encontrado" });

  const checklist = req.tenantData.checklistEventoRecursos
    .filter((c) => c.eventoId === evento.id)
    .map((c) => ({ ...c, recurso: req.tenantData.recursosFerramentas.find((r) => r.id === c.recursoId) }));

  const vindasDoEvento = req.tenantData.vindas.filter((v) => v.eventoId === evento.id);

  res.json({ ...evento, tipoEventoInfo: tipoEventoInfo(evento.tipoEvento, req.tenantData), checklist, vindas: vindasDoEvento });
});

// POST /api/eventos — cria evento. O tipoEvento escolhido determina se a
// lógica de logística artística (artistas/vindas) é relevante e que
// categorias de recursos são sugeridas no checklist inicial.
router.post("/", validate(schemas.criarEvento), (req, res) => {
  const { nome, tipoEvento, local, dataInicio, dataFim, orcamentoTotal, empresasParceiras } = req.body;

  const info = tipoEventoInfo(tipoEvento, req.tenantData);
  if (!info) {
    const tipos = mergeTiposComPersonalizacao(req.tenantData);
    return res.status(400).json({ error: "tipo_evento_invalido", message: `tipoEvento deve ser um de: ${tipos.map((t) => t.valor).join(", ")}` });
  }

  const eventos = req.tenantData.eventos;
  const novo = {
    id: nextId(eventos),
    nome,
    tipoEvento,
    local: local || "",
    dataInicio: dataInicio || null,
    dataFim: dataFim || null,
    orcamentoTotal: orcamentoTotal || 0,
    custoRealTotal: 0,
    statusEvento: "planeamento",
    empresasParceiras: Array.isArray(empresasParceiras)
      ? empresasParceiras
      : (empresasParceiras ? String(empresasParceiras).split(",").map((s) => s.trim()).filter(Boolean) : []),
    criadoEm: new Date().toISOString(),
  };
  eventos.push(novo);

  // Actualiza o evento activo do tenant para o último criado — reflecte-se
  // automaticamente no Topbar / Visão Geral do dashboard.
  req.tenantData.tenant.eventoAtivo = novo.nome;
  if (novo.local) req.tenantData.tenant.cidade = novo.local;

  // Pré-popula o checklist com os recursos do catálogo do tenant cujas
  // categorias batem com as sugeridas para este tipo de evento — dá ao
  // utilizador um ponto de partida em vez de um formulário vazio.
  const recursosSugeridos = req.tenantData.recursosFerramentas.filter((r) =>
    info.categoriasRecursosSugeridas.includes(r.categoria)
  );
  const checklist = req.tenantData.checklistEventoRecursos;
  recursosSugeridos.forEach((recurso) => {
    checklist.push({
      id: nextId(checklist),
      eventoId: novo.id,
      recursoId: recurso.id,
      quantidadeNecessaria: 1,
      quantidadeEntregue: 0,
      statusSemaforo: "pendente",
    });
  });

  res.status(201).json({ ...novo, tipoEventoInfo: info });
});

// PATCH /api/eventos/:id — edita campos do evento
router.patch("/:id", (req, res) => {
  const evento = req.tenantData.eventos.find((e) => e.id === Number(req.params.id));
  if (!evento) return res.status(404).json({ error: "evento_nao_encontrado" });

  if (evento.clonadoDe != null && (evento.edicoesRestantes ?? 1) <= 0) {
    return res.status(403).json({
      error: "edicao_bloqueada",
      message: "Este evento duplicado já foi editado uma vez. Não é possível alterar novamente.",
      aviso: "Segunda edição bloqueada — evento clonado de outro registo.",
    });
  }

  const eraClone = evento.clonadoDe != null;
  Object.assign(evento, req.body, { id: evento.id });
  if (eraClone) {
    evento.edicoesRestantes = Math.max(0, (evento.edicoesRestantes ?? 1) - 1);
  }
  sincronizarEstadosEventos(req.tenantData);
  res.json(evento);
});

// POST /api/eventos/:id/clonar — clona o evento (de qualquer tipo) e todo
// o seu checklist de recursos. Ver Plano de Projeto, secção 9.3: as novas
// datas são reiniciadas, quantidadeEntregue volta a 0 e statusSemaforo
// volta a 'pendente' — a lógica é a mesma independentemente do tipo de
// evento, porque opera sobre o checklist genérico, não sobre lógica
// artística específica.
router.post("/:id/clonar", (req, res) => {
  const original = req.tenantData.eventos.find((e) => e.id === Number(req.params.id));
  if (!original) return res.status(404).json({ error: "evento_nao_encontrado" });

  const eventos = req.tenantData.eventos;
  const novoEvento = {
    ...original,
    id: nextId(eventos),
    nome: `${original.nome} (cópia)`,
    dataInicio: null,
    dataFim: null,
    custoRealTotal: 0,
    statusEvento: "planeamento",
    clonadoDe: original.id,
    edicoesRestantes: 1,
    empresasParceiras: [...(original.empresasParceiras || [])],
    criadoEm: new Date().toISOString(),
  };
  eventos.push(novoEvento);

  const checklist = req.tenantData.checklistEventoRecursos;
  const itensOriginais = checklist.filter((c) => c.eventoId === original.id);
  const novosItens = itensOriginais.map((item) => ({
    ...item,
    id: nextId(checklist) + itensOriginais.indexOf(item), // garante IDs únicos mesmo em lote
    eventoId: novoEvento.id,
    quantidadeEntregue: 0,
    statusSemaforo: "pendente",
  }));
  checklist.push(...novosItens);

  res.status(201).json({
    ...novoEvento,
    tipoEventoInfo: tipoEventoInfo(novoEvento.tipoEvento, req.tenantData),
    checklist: novosItens,
  });
});

export default router;
