import jwt from "jsonwebtoken";
import { securityConfig } from "../config/security.config.js";

function segredoOuFalhaCedo() {
  const segredo = securityConfig.jwt.secret;
  if (!segredo) {
    throw new Error("JWT_SECRET não está definido. Define-o no .env do backend (mínimo 32 caracteres aleatórios).");
  }
  return segredo;
}

/**
 * Emite o access token de curta duração. Claims obrigatórios: tenant_id e
 * role — é isto que substitui o header `x-tenant-id` livre por algo
 * assinado que o cliente não pode forjar (ver Plano de Projeto secção 5.2,
 * agora implementado a sério).
 */
export function assinarAccessToken({ userId, tenantId, role }) {
  return jwt.sign({ tenant_id: tenantId, role }, segredoOuFalhaCedo(), {
    subject: String(userId),
    expiresIn: securityConfig.jwt.expiresIn,
    issuer: securityConfig.jwt.issuer,
  });
}

export function assinarRefreshToken({ userId, tenantId }) {
  return jwt.sign({ tenant_id: tenantId, tipo: "refresh" }, segredoOuFalhaCedo(), {
    subject: String(userId),
    expiresIn: securityConfig.jwt.refreshExpiresIn,
    issuer: securityConfig.jwt.issuer,
  });
}

export function verificarToken(token) {
  return jwt.verify(token, segredoOuFalhaCedo(), { issuer: securityConfig.jwt.issuer });
}
