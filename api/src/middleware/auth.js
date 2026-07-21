import { verificarToken } from "../lib/jwt.js";
import db from "../data/db.js";

/**
 * Middleware de autenticação. Substitui `resolveTenant` (que confiava
 * cegamente no header `x-tenant-id`) como fonte de verdade para
 * `req.tenantId`. O tenant e o papel do utilizador vêm agora de um JWT
 * assinado pelo servidor — o cliente não pode simplesmente mudar um
 * header para ler dados de outro tenant.
 *
 * Modo de demonstração: se `DEMO_SEM_AUTH=true` no .env (nunca em
 * produção), cai de volta para o comportamento antigo baseado em header,
 * para não quebrar o modo protótipo/demo já existente. Isto é explícito e
 * visível nos logs — não é um "bypass silencioso".
 */
export function requireAuth(req, res, next) {
  const authHeader = req.header("authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;

  if (!token) {
    if (process.env.DEMO_SEM_AUTH === "true") {
      console.warn("⚠️  DEMO_SEM_AUTH ativo — a usar header x-tenant-id sem verificação. NUNCA usar isto em produção.");
      return resolverTenantPorHeaderDemo(req, res, next);
    }
    return res.status(401).json({ error: "nao_autenticado", message: "Token de acesso em falta." });
  }

  try {
    const payload = verificarToken(token);
    const tenantData = db[payload.tenant_id];
    if (!tenantData) {
      return res.status(401).json({ error: "tenant_invalido", message: "Tenant do token não existe." });
    }
    req.userId = payload.sub;
    req.tenantId = payload.tenant_id;
    req.tenantData = tenantData;
    req.role = payload.role;
    next();
  } catch (err) {
    return res.status(401).json({ error: "token_invalido", message: "Sessão expirada ou token inválido. Autentica-te novamente." });
  }
}

function resolverTenantPorHeaderDemo(req, res, next) {
  const tenantId = req.header("x-tenant-id") || "nova-era";
  const tenantData = db[tenantId];
  if (!tenantData) return res.status(404).json({ error: "tenant_not_found" });
  req.tenantId = tenantId;
  req.tenantData = tenantData;
  req.role = "admin"; // modo demo: acesso total, propositadamente visível nos logs
  next();
}

/**
 * RBAC simples por papel. Uso: router.delete("/:id", requireRole("admin"), ...).
 * Papéis esperados: "admin", "coordenador", "operacional", "leitura".
 */
export function requireRole(...papeisPermitidos) {
  return (req, res, next) => {
    if (!req.role) return res.status(401).json({ error: "nao_autenticado" });
    if (!papeisPermitidos.includes(req.role)) {
      return res.status(403).json({
        error: "acesso_negado",
        message: `Esta ação requer um dos papéis: ${papeisPermitidos.join(", ")}.`,
      });
    }
    next();
  };
}
