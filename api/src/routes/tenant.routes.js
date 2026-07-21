import { Router } from "express";
import { requireRole } from "../middleware/auth.js";

const router = Router();

function deepMerge(target, patch) {
  Object.keys(patch || {}).forEach((key) => {
    if (patch[key] && typeof patch[key] === "object" && !Array.isArray(patch[key]) && typeof target[key] === "object") {
      deepMerge(target[key], patch[key]);
    } else {
      target[key] = patch[key];
    }
  });
  return target;
}

function registarLog(tenantData, autor, acao) {
  const logs = tenantData.logsAtividade || (tenantData.logsAtividade = []);
  logs.unshift({ id: logs.length ? Math.max(...logs.map((l) => l.id)) + 1 : 1, autor: autor || "Administrador", acao, criadoEm: new Date().toISOString() });
}

// GET /api/tenant — dados do organizador atual e módulos ativos
router.get("/", (req, res) => {
  res.json(req.tenantData.tenant);
});

// PATCH /api/tenant/modulos — ativa/desativa um módulo para este tenant
router.patch("/modulos", requireRole("admin", "coordenador"), (req, res) => {
  const { modulo, ativo } = req.body;
  if (!modulo || typeof ativo !== "boolean") {
    return res.status(400).json({ error: "payload_invalido", message: "Esperado { modulo: string, ativo: boolean }" });
  }

  const tenant = req.tenantData.tenant;
  const jaAtivo = tenant.modulosAtivos.includes(modulo);

  if (ativo && !jaAtivo) {
    tenant.modulosAtivos.push(modulo);
  } else if (!ativo && jaAtivo) {
    tenant.modulosAtivos = tenant.modulosAtivos.filter((m) => m !== modulo);
  }
  registarLog(req.tenantData, null, `${ativo ? "Ativou" : "Desativou"} o módulo "${modulo}"`);

  res.json(tenant);
});

// ---------- Menu Configurações ----------

// GET /api/tenant/configuracoes — todas as configurações do tenant
router.get("/configuracoes", (req, res) => {
  res.json(req.tenantData.config || {});
});

// PATCH /api/tenant/configuracoes — atualização parcial (deep merge) de qualquer secção
// Body esperado: { alertas?, guardrails?, seguranca?, featureToggles?, compliance?, integracoes? }
router.patch("/configuracoes", requireRole("admin"), (req, res) => {
  if (!req.tenantData.config) req.tenantData.config = {};
  deepMerge(req.tenantData.config, req.body);
  registarLog(req.tenantData, null, "Atualizou as configurações do Tenant");
  res.json(req.tenantData.config);
});

// GET /api/tenant/uso — quotas de armazenamento/recursos + utilizadores concorrentes
router.get("/uso", (req, res) => {
  const t = req.tenantData;
  const quotas = t.quotas || {};
  res.json({
    quotas: {
      ...quotas,
      artistasCadastrados: (t.artistas || []).length,
      integrantesCadastrados: (t.integrantes || []).length,
      eventosCadastrados: (t.eventos || []).length,
      percentualEspacoAnexosUsado: quotas.espacoAnexosLimiteMB
        ? Math.round(((quotas.espacoAnexosUsadoMB || 0) / quotas.espacoAnexosLimiteMB) * 100)
        : 0,
    },
    usuariosConectados: t.usuariosConectados || [],
    totalConectados: (t.usuariosConectados || []).length,
    modulosAtivos: t.tenant?.modulosAtivos || [],
    matrizModulos: [
      { modulo: "artistas", ativo: (t.tenant?.modulosAtivos || []).includes("artistas") },
      { modulo: "comitivas", ativo: (t.tenant?.modulosAtivos || []).includes("comitivas") },
      { modulo: "motoristas_pwa", ativo: (t.tenant?.modulosAtivos || []).includes("motoristas_pwa") },
      { modulo: "alertas", ativo: (t.tenant?.modulosAtivos || []).includes("alertas") },
      { modulo: "bi", ativo: (t.tenant?.modulosAtivos || []).includes("bi") },
      { modulo: "eventos", ativo: (t.tenant?.modulosAtivos || []).includes("eventos") },
    ],
  });
});

// GET /api/tenant/logs — histórico de atividade/segurança do tenant
router.get("/logs", (req, res) => {
  res.json(req.tenantData.logsAtividade || []);
});

// POST /api/tenant/logs — regista uma entrada manual no log (ex: ação sensível do frontend)
router.post("/logs", (req, res) => {
  const { autor, acao } = req.body;
  if (!acao) return res.status(400).json({ error: "payload_invalido", message: "Campo obrigatório: acao" });
  registarLog(req.tenantData, autor, acao);
  res.status(201).json(req.tenantData.logsAtividade[0]);
});

export default router;
