import helmet from "helmet";
import { securityConfig } from "../config/security.config.js";

/**
 * Helmet configurado com CSP rígida (ver security.config.js). Bloqueia por
 * omissão qualquer origem que não seja a própria API ou o frontend
 * configurado — mitiga XSS refletido/armazenado e clickjacking.
 */
export const helmetMiddleware = helmet({
  contentSecurityPolicy: {
    useDefaults: false,
    directives: Object.fromEntries(
      Object.entries(securityConfig.csp.directives).filter(([, v]) => v !== null)
    ),
  },
  crossOriginResourcePolicy: { policy: "same-site" },
  referrerPolicy: { policy: "no-referrer" },
  hsts: securityConfig.isProd ? { maxAge: 31536000, includeSubDomains: true, preload: true } : false,
});

// ---------- Sanitização contra XSS/SQL-injection ----------

// Padrões de payload tipicamente usados em SQLi. Isto é uma camada extra
// (defence in depth) — a proteção real contra SQLi vem de usar sempre
// queries parametrizadas (ver backend/src/db/mysqlPool.js), nunca de
// concatenar strings. Este middleware serve para apanhar tentativas óbvias
// mais cedo e registá-las no log de auditoria.
const SQLI_PATTERN = /(\b(UNION\s+SELECT|SELECT\s+.*\s+FROM|INSERT\s+INTO|DROP\s+TABLE|OR\s+1\s*=\s*1|;\s*--)\b)/i;
const XSS_PATTERN = /<script[\s>]|javascript:|on\w+\s*=|<iframe[\s>]/i;

function sanitizarValor(valor) {
  if (typeof valor === "string") {
    // Remove tags <script>/<iframe> e atributos on* — mantém o texto legível
    // em vez de rejeitar o pedido inteiro, exceto quando o padrão é claramente
    // malicioso (nesse caso o pedido é bloqueado, ver sanitizeInputs).
    return valor.replace(/<\/?(script|iframe)[^>]*>/gi, "").trim();
  }
  if (Array.isArray(valor)) return valor.map(sanitizarValor);
  if (valor && typeof valor === "object") {
    const limpo = {};
    for (const [k, v] of Object.entries(valor)) limpo[k] = sanitizarValor(v);
    return limpo;
  }
  return valor;
}

function contemPayloadMalicioso(valor) {
  if (typeof valor === "string") return SQLI_PATTERN.test(valor) || XSS_PATTERN.test(valor);
  if (Array.isArray(valor)) return valor.some(contemPayloadMalicioso);
  if (valor && typeof valor === "object") return Object.values(valor).some(contemPayloadMalicioso);
  return false;
}

/**
 * Middleware global: bloqueia payloads com assinatura óbvia de SQLi/XSS e
 * sanitiza o resto (trim + remoção de tags perigosas). Aplicar antes das
 * rotas de negócio.
 */
export function sanitizeInputs(req, res, next) {
  for (const fonte of [req.body, req.query, req.params]) {
    if (fonte && contemPayloadMalicioso(fonte)) {
      req.app.locals.auditLog?.registar({
        tipo: "seguranca_payload_bloqueado",
        tenantId: req.tenantId || "desconhecido",
        ip: req.ip,
        rota: req.originalUrl,
      });
      return res.status(400).json({ error: "payload_rejeitado", message: "Pedido contém conteúdo não permitido." });
    }
  }
  if (req.body) req.body = sanitizarValor(req.body);
  next();
}
