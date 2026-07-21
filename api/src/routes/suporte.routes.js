import { Router } from "express";
import db from "../data/db.js";
import { validate, schemas } from "../middleware/validate.js";
import { limitarSuporte } from "../middleware/rateLimiter.js";
import { requireRole } from "../middleware/auth.js";
import { notificarNovoTicket, notificarRespostaAoCliente } from "../services/emailNotificacao.service.js";
import { enviarSmsCritico } from "../services/smsNotificacao.service.js";

/**
 * Módulo "Suporte & Feedback" — arquitetura de dois fluxos deliberadamente
 * separados (ver documento de arquitetura fornecido):
 *
 *   SUPORTE  → bug/dúvida/financeiro. Campos: categoria, urgência, descrição.
 *              Se categoria=ERRO e urgência=ALTA, dispara email marcado
 *              [URGENTE] + tentativa de SMS.
 *
 *   FEEDBACK → sugestão/roadmap. Campos: módulo afetado, descrição, e a
 *              opção de tornar a ideia pública (visível/votável por outros
 *              tenants no roadmap) ou mantê-la privada.
 *
 * Isto evita uma caixa de texto genérica que mistura os dois — o BI do
 * founder consegue depois responder "quais os 5 módulos mais pedidos" só
 * porque os dados já nascem categorizados.
 */
const router = Router();

function nextId(arr) {
  return arr.length ? Math.max(...arr.map((x) => x.id)) + 1 : 1;
}

function ticketPublicoSeguro(ticket) {
  // Vista pública do roadmap nunca expõe quem pediu (privacidade entre
  // tenants concorrentes) nem o tenant de origem.
  const { usuarioId, usuarioNome, tenantId, ...resto } = ticket;
  return resto;
}

// POST /api/suporte/tickets — abre um novo chamado (Suporte ou Feedback)
router.post("/tickets", limitarSuporte, validate(schemas.criarTicket), async (req, res) => {
  const tickets = req.tenantData.suporteTickets;
  const agora = new Date().toISOString();

  const novo = {
    id: nextId(
      // IDs únicos globais (não só por tenant) simplificam o link direto
      // do email "Abrir no painel" — soma 1 ao maior ID visto em qualquer tenant.
      Object.values(db).flatMap((t) => t.suporteTickets || [])
    ),
    tenantId: req.tenantId,
    usuarioId: req.userId || null,
    usuarioNome: req.tenantData.usuarios?.find((u) => String(u.id) === String(req.userId))?.nome || "Utilizador",
    tipoFluxo: req.body.tipoFluxo,
    categoria: req.body.categoria,
    urgencia: req.body.tipoFluxo === "SUPORTE" ? req.body.urgencia : null,
    moduloAfetado: req.body.tipoFluxo === "FEEDBACK" ? req.body.moduloAfetado : null,
    assunto: req.body.assunto,
    descricao: req.body.descricao,
    contextoTecnico: req.body.tipoFluxo === "SUPORTE" ? (req.body.contextoTecnico || null) : null,
    publico: req.body.tipoFluxo === "FEEDBACK" ? Boolean(req.body.publico) : false,
    votosComunidade: 0,
    status: "NOVO",
    criadoEm: agora,
    atualizadoEm: agora,
  };

  tickets.push(novo);

  notificarNovoTicket(novo).catch(() => {});
  if (novo.categoria === "ERRO" && novo.urgencia === "ALTA") {
    enviarSmsCritico(
      `SGBILE Alerta: ${novo.usuarioNome} (${novo.tenantId}) reportou uma falha crítica — "${novo.assunto}". Ticket #${novo.id}.`
    ).catch(() => {});
  }

  res.status(201).json(novo);
});

// GET /api/suporte/tickets/meus — histórico do próprio utilizador
router.get("/tickets/meus", (req, res) => {
  const tickets = (req.tenantData.suporteTickets || [])
    .filter((t) => String(t.usuarioId) === String(req.userId))
    .sort((a, b) => new Date(b.criadoEm) - new Date(a.criadoEm));
  res.json(tickets);
});

// GET /api/suporte/tickets/:id — detalhe + mensagens (só o dono ou admin/coordenador)
router.get("/tickets/:id", (req, res) => {
  const ticket = req.tenantData.suporteTickets.find((t) => t.id === Number(req.params.id));
  if (!ticket) return res.status(404).json({ error: "ticket_nao_encontrado" });
  const podeVer = String(ticket.usuarioId) === String(req.userId) || ["admin", "coordenador"].includes(req.role);
  if (!podeVer) return res.status(403).json({ error: "acesso_negado" });

  const mensagens = req.tenantData.suporteMensagens
    .filter((m) => m.ticketId === ticket.id)
    .sort((a, b) => new Date(a.criadoEm) - new Date(b.criadoEm));
  res.json({ ...ticket, mensagens });
});

// POST /api/suporte/tickets/:id/mensagens — responder num chamado (cliente ou founder)
router.post("/tickets/:id/mensagens", validate(schemas.adicionarMensagemSuporte), async (req, res) => {
  const ticket = req.tenantData.suporteTickets.find((t) => t.id === Number(req.params.id));
  if (!ticket) return res.status(404).json({ error: "ticket_nao_encontrado" });

  const ehFounder = ["admin", "coordenador"].includes(req.role);
  const podeEscrever = String(ticket.usuarioId) === String(req.userId) || ehFounder;
  if (!podeEscrever) return res.status(403).json({ error: "acesso_negado" });

  const mensagens = req.tenantData.suporteMensagens || (req.tenantData.suporteMensagens = []);
  const novaMensagem = {
    id: nextId(mensagens),
    ticketId: ticket.id,
    remetente: ehFounder ? "FUNDADOR" : "CLIENTE",
    mensagem: req.body.mensagem,
    criadoEm: new Date().toISOString(),
  };
  mensagens.push(novaMensagem);

  ticket.atualizadoEm = novaMensagem.criadoEm;
  if (ehFounder && ticket.status === "NOVO") ticket.status = "RESPONDIDO";

  if (ehFounder) {
    const cliente = req.tenantData.usuarios?.find((u) => String(u.id) === String(ticket.usuarioId));
    notificarRespostaAoCliente({ emailCliente: cliente?.email, ticket, mensagem: req.body.mensagem }).catch(() => {});
  }

  res.status(201).json(novaMensagem);
});

// ---------- Roadmap público (feedback tornado visível entre tenants) ----------

// GET /api/suporte/roadmap — ideias públicas, ordenadas por votos
router.get("/roadmap", (req, res) => {
  const todasAsIdeias = Object.values(db)
    .flatMap((tenantData) => tenantData.suporteTickets || [])
    .filter((t) => t.tipoFluxo === "FEEDBACK" && t.publico)
    .sort((a, b) => b.votosComunidade - a.votosComunidade)
    .map(ticketPublicoSeguro);
  res.json(todasAsIdeias);
});

// POST /api/suporte/roadmap/:id/votar — apoiar uma ideia (1 voto por utilizador por ticket)
router.post("/roadmap/:id/votar", (req, res) => {
  const idTicket = Number(req.params.id);
  let ticketEncontrado = null;
  let tenantDono = null;
  for (const [tId, tenantData] of Object.entries(db)) {
    const t = (tenantData.suporteTickets || []).find((x) => x.id === idTicket);
    if (t) {
      ticketEncontrado = t;
      tenantDono = tId;
      break;
    }
  }
  if (!ticketEncontrado || !ticketEncontrado.publico) {
    return res.status(404).json({ error: "ideia_nao_encontrada" });
  }

  const votos = tenantDono ? db[tenantDono].suporteVotos || (db[tenantDono].suporteVotos = []) : [];
  const jaVotou = votos.some((v) => v.ticketId === idTicket && v.tenantId === req.tenantId && v.usuarioId === req.userId);
  if (jaVotou) {
    return res.status(409).json({ error: "ja_votou", message: "Já apoiaste esta ideia." });
  }

  votos.push({ ticketId: idTicket, tenantId: req.tenantId, usuarioId: req.userId, criadoEm: new Date().toISOString() });
  ticketEncontrado.votosComunidade += 1;
  res.json(ticketPublicoSeguro(ticketEncontrado));
});

// ---------- Painel do founder (admin/coordenador) ----------

// GET /api/suporte/admin/tickets — todos os chamados de todos os tenants, mais recentes primeiro
router.get("/admin/tickets", requireRole("admin", "coordenador"), (req, res) => {
  const todos = Object.values(db)
    .flatMap((tenantData) => tenantData.suporteTickets || [])
    .sort((a, b) => new Date(b.criadoEm) - new Date(a.criadoEm));
  res.json(todos);
});

// PATCH /api/suporte/admin/tickets/:id/status — o founder atualiza o estado do chamado
router.patch("/admin/tickets/:id/status", requireRole("admin", "coordenador"), validate(schemas.atualizarStatusTicket), (req, res) => {
  const idTicket = Number(req.params.id);
  let ticketEncontrado = null;
  for (const tenantData of Object.values(db)) {
    const t = (tenantData.suporteTickets || []).find((x) => x.id === idTicket);
    if (t) { ticketEncontrado = t; break; }
  }
  if (!ticketEncontrado) return res.status(404).json({ error: "ticket_nao_encontrado" });

  ticketEncontrado.status = req.body.status;
  ticketEncontrado.atualizadoEm = new Date().toISOString();
  res.json(ticketEncontrado);
});

export default router;
