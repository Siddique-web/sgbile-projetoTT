import rateLimit from "express-rate-limit";
import { securityConfig } from "../config/security.config.js";

/**
 * Fábrica de rate limiters por chave `tenant+IP`, não só por IP — importante
 * num SaaS multi-tenant: um tenant abusivo não deve conseguir esgotar a
 * quota de outro tenant que partilhe o mesmo NAT/proxy corporativo.
 *
 * Nota de escala: isto usa o armazenamento em memória por defeito do
 * express-rate-limit, o que é suficiente para uma única instância. Assim
 * que houver mais do que um processo/instância da API (PM2 cluster,
 * múltiplos containers), trocar o `store` por um RedisStore
 * (rate-limit-redis) para que o limite seja partilhado entre instâncias —
 * caso contrário cada instância aplica o limite de forma independente e o
 * atacante consegue N vezes mais pedidos do que o previsto.
 */
function criarLimiter({ windowMs, max }, mensagem) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => `${req.tenantId || "sem-tenant"}:${req.ip}`,
    handler: (req, res) => {
      req.app.locals.auditLog?.registar({
        tipo: "rate_limit_excedido",
        tenantId: req.tenantId || "desconhecido",
        ip: req.ip,
        rota: req.originalUrl,
      });
      res.status(429).json({ error: "demasiados_pedidos", message: mensagem });
    },
  });
}

export const limitarAutenticacao = criarLimiter(
  securityConfig.rateLimit.auth,
  "Demasiadas tentativas de autenticação. Tenta novamente dentro de 15 minutos."
);

export const limitarEscrita = criarLimiter(
  securityConfig.rateLimit.escrita,
  "Demasiadas alterações num curto período. Aguarda um momento e tenta novamente."
);

export const limitarExportacao = criarLimiter(
  securityConfig.rateLimit.exportacao,
  "Limite de exportações (Excel/PDF) atingido para este minuto. Aguarda antes de gerar outro relatório."
);

export const limitarLeitura = criarLimiter(
  securityConfig.rateLimit.leitura,
  "Demasiados pedidos. Abranda o ritmo de chamadas à API."
);

// Suporte & Feedback: no máximo 3 chamados novos por hora por utilizador —
// impede scripts/spam de inundarem a caixa de entrada do founder e a BD.
export const limitarSuporte = criarLimiter(
  { windowMs: 60 * 60 * 1000, max: 3 },
  "Atingiste o limite de 3 chamados por hora. Aguarda antes de abrir outro."
);

/**
 * Aplica automaticamente o limiter certo consoante o verbo HTTP —
 * conveniente para montar em app.use() global sem instrumentar rota a rota.
 */
export function rateLimitPorMetodo(req, res, next) {
  const metodo = req.method.toUpperCase();
  if (metodo === "GET") return limitarLeitura(req, res, next);
  return limitarEscrita(req, res, next);
}
