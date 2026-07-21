import { Router } from "express";
import { z } from "zod";
import { validate } from "../middleware/validate.js";

const router = Router();

const schemaConsentimento = z.object({
  categorias: z.object({
    essenciais: z.literal(true), // sempre true — nunca opcional
    analitica: z.boolean().default(false),
    marketing: z.boolean().default(false),
  }),
});

const schemaSolicitacao = z.object({
  tipo: z.enum(["acesso", "retificacao", "eliminacao", "portabilidade"]),
  emailTitular: z.string().trim().email(),
  detalhes: z.string().trim().max(2000).optional(),
});

// POST /api/privacidade/consentimento — regista o consentimento de cookies/tratamento
// de dados do utilizador, com timestamp e IP, conforme exigido pela Lei de
// Transações Eletrónicas (Lei nº 3/2017) e pela nova Lei de Proteção de
// Dados Pessoais (consentimento livre, prévio e informado, e prova disso).
router.post("/consentimento", validate(schemaConsentimento), (req, res) => {
  const registo = {
    id: (req.tenantData.consentimentosPrivacidade.at(-1)?.id || 0) + 1,
    userId: req.userId || null,
    ip: req.ip,
    categorias: req.body.categorias,
    userAgent: req.header("user-agent") || null,
    criadoEm: new Date().toISOString(),
  };
  req.tenantData.consentimentosPrivacidade.push(registo);
  res.status(201).json(registo);
});

router.get("/consentimento/ultimo", (req, res) => {
  const ultimo = req.tenantData.consentimentosPrivacidade
    .filter((c) => c.userId === req.userId)
    .at(-1);
  res.json(ultimo || null);
});

// POST /api/privacidade/solicitacoes — direito do titular dos dados (acesso,
// retificação, eliminação, portabilidade) — ver Plano de Projeto e o
// checklist legal: o titular tem o direito de solicitar a eliminação dos
// seus dados/perfil da plataforma.
router.post("/solicitacoes", validate(schemaSolicitacao), (req, res) => {
  const solicitacao = {
    id: (req.tenantData.solicitacoesTitularDados.at(-1)?.id || 0) + 1,
    ...req.body,
    status: "pendente",
    criadoEm: new Date().toISOString(),
  };
  req.tenantData.solicitacoesTitularDados.push(solicitacao);
  res.status(201).json({
    ...solicitacao,
    mensagem: "Pedido registado. A equipa de proteção de dados responde dentro do prazo legal aplicável.",
  });
});

// GET /api/privacidade/solicitacoes — apenas admin/coordenador vê a fila de pedidos
router.get("/solicitacoes", (req, res) => {
  if (!["admin", "coordenador"].includes(req.role)) {
    return res.status(403).json({ error: "acesso_negado" });
  }
  res.json(req.tenantData.solicitacoesTitularDados);
});

router.patch("/solicitacoes/:id", (req, res) => {
  if (!["admin", "coordenador"].includes(req.role)) {
    return res.status(403).json({ error: "acesso_negado" });
  }
  const solicitacao = req.tenantData.solicitacoesTitularDados.find((s) => s.id === Number(req.params.id));
  if (!solicitacao) return res.status(404).json({ error: "solicitacao_nao_encontrada" });
  const statusPermitido = z.enum(["pendente", "em_analise", "concluido", "recusado"]).safeParse(req.body.status);
  if (!statusPermitido.success) return res.status(400).json({ error: "status_invalido" });
  solicitacao.status = statusPermitido.data;
  solicitacao.atualizadoEm = new Date().toISOString();
  res.json(solicitacao);
});

export default router;
