import { Router } from "express";
import db from "../data/db.js";
import { verifyPassword } from "../lib/password.js";
import { assinarAccessToken, assinarRefreshToken, verificarToken } from "../lib/jwt.js";
import { validate, schemas } from "../middleware/validate.js";
import { limitarAutenticacao } from "../middleware/rateLimiter.js";

const router = Router();

// POST /api/auth/login — autenticação real (substitui o header livre x-tenant-id)
router.post("/login", limitarAutenticacao, validate(schemas.loginCredenciais), (req, res) => {
  try {
    const { email, senha, tenantId } = req.body;
    const idTenant = tenantId || "nova-era";
    const tenantData = db[idTenant];

    if (!tenantData) {
      return res.status(401).json({ error: "credenciais_invalidas", message: "Email, tenant ou palavra-passe incorretos." });
    }

    const utilizador = (tenantData.usuarios || []).find((u) => u.email.toLowerCase() === email.toLowerCase());

    // Mensagem de erro idêntica quer o email exista quer não — evita
    // "enumeração de utilizadores" (um atacante não consegue descobrir
    // quais emails existem testando a resposta de erro).
    if (!utilizador || !verifyPassword(senha, utilizador.senhaHash)) {
      tenantData.logsAtividade?.unshift({
        id: (tenantData.logsAtividade.at(-1)?.id || 0) + 1,
        autor: email,
        acao: "Tentativa de login falhada",
        criadoEm: new Date().toISOString(),
      });
      return res.status(401).json({ error: "credenciais_invalidas", message: "Email, tenant ou palavra-passe incorretos." });
    }

    const accessToken = assinarAccessToken({ userId: utilizador.id, tenantId: idTenant, role: utilizador.role });
    const refreshToken = assinarRefreshToken({ userId: utilizador.id, tenantId: idTenant });

    tenantData.logsAtividade?.unshift({
      id: (tenantData.logsAtividade.at(-1)?.id || 0) + 1,
      autor: utilizador.nome,
      acao: "Iniciou sessão",
      criadoEm: new Date().toISOString(),
    });

    res.json({
      accessToken,
      refreshToken,
      utilizador: { id: utilizador.id, nome: utilizador.nome, email: utilizador.email, role: utilizador.role },
      tenantId: idTenant,
    });
  } catch (err) {
    // Nunca deixar um erro inesperado (ex: JWT_SECRET em falta) rebentar
    // como um 500 em bruto sem corpo JSON — o frontend precisa sempre de
    // um { error, message } para conseguir mostrar o toast certo.
    console.error("🔴 Erro inesperado no login:", err.message);
    res.status(500).json({ error: "erro_interno", message: "Não foi possível iniciar sessão de momento. Tenta novamente em instantes." });
  }
});

// POST /api/auth/refresh — troca um refresh token válido por um novo access token
router.post("/refresh", (req, res) => {
  const { refreshToken } = req.body || {};
  if (!refreshToken) return res.status(400).json({ error: "refresh_token_em_falta" });

  try {
    const payload = verificarToken(refreshToken);
    if (payload.tipo !== "refresh") throw new Error("token não é um refresh token");

    const tenantData = db[payload.tenant_id];
    const utilizador = tenantData?.usuarios?.find((u) => String(u.id) === String(payload.sub));
    if (!utilizador) return res.status(401).json({ error: "sessao_invalida" });

    const accessToken = assinarAccessToken({ userId: utilizador.id, tenantId: payload.tenant_id, role: utilizador.role });
    res.json({ accessToken });
  } catch {
    res.status(401).json({ error: "refresh_token_invalido", message: "Sessão expirada. Autentica-te novamente." });
  }
});

export default router;
