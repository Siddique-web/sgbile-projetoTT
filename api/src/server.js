// CRÍTICO: "dotenv/config" tem de ser o PRIMEIRO import deste ficheiro.
// Em ESM, todos os imports são "hoisted" e os módulos importados executam
// pela ordem em que aparecem no código-fonte, ANTES do resto do código
// deste ficheiro correr — incluindo antes de qualquer `dotenv.config()`
// escrito mais abaixo. Isso significava que `security.config.js` (e
// qualquer outro módulo que leia `process.env.*` no topo do ficheiro) via
// sempre as variáveis de ambiente vazias, porque era importado antes do
// .env ser carregado. Este import de efeito colateral resolve isso: ao
// importar "dotenv/config", o dotenv já corre `config()` sozinho, e por
// ser o primeiro import do ficheiro, executa antes de tudo o resto.
import "dotenv/config";

import express from "express";
import cors from "cors";

import { validarSegredosCriticos, securityConfig } from "./config/security.config.js";
import { helmetMiddleware, sanitizeInputs } from "./middleware/security.js";
import { rateLimitPorMetodo, limitarExportacao } from "./middleware/rateLimiter.js";
import { requireAuth } from "./middleware/auth.js";
import { auditarEscritas, auditLog } from "./middleware/auditLog.js";
import authRoutes from "./routes/auth.routes.js";
import healthRoutes from "./routes/health.routes.js";
import privacidadeRoutes from "./routes/privacidade.routes.js";
import suporteRoutes from "./routes/suporte.routes.js";
import tenantRoutes from "./routes/tenant.routes.js";
import comitivasRoutes from "./routes/comitivas.routes.js";
import alertasRoutes from "./routes/alertas.routes.js";
import motoristasRoutes from "./routes/motoristas.routes.js";
import ridersRoutes from "./routes/riders.routes.js";
import biRoutes from "./routes/bi.routes.js";
import artistasRoutes from "./routes/artistas.routes.js";
import vindasRoutes from "./routes/vindas.routes.js";
import eventosRoutes from "./routes/eventos.routes.js";
import eventosExpansaoRoutes from "./routes/eventos_expansao.routes.js";
import integrantesRoutes from "./routes/integrantes.routes.js";
import recursosRoutes from "./routes/recursos.routes.js";
import catalogoRoutes from "./routes/catalogo.routes.js";
import notificacoesRoutes from "./routes/notificacoes.routes.js";

validarSegredosCriticos();

const app = express();
const PORT = process.env.PORT || 4000;

app.set("trust proxy", 1);

app.use(helmetMiddleware);
app.use(cors({ origin: securityConfig.corsOrigin, credentials: true }));
app.use(express.json({ limit: "2mb" }));
app.use(sanitizeInputs);
app.use(rateLimitPorMetodo);

app.locals.auditLog = auditLog;

app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} ${req.method} ${req.originalUrl}`);
  next();
});

// CORREÇÃO (auditoria encontrada): este middleware precisa de envolver
// `res.json` ANTES de qualquer rota responder, para conseguir interceptar
// a resposta e registar a escrita no log de auditoria / invalidar o cache.
// Um middleware registado com app.use() DEPOIS das rotas nunca chega a
// correr para pedidos que essas rotas já respondem — confirmado com um
// teste isolado (Express não invoca middleware posterior a uma resposta
// já enviada). Estava registado depois de todas as rotas, tornando o log
// de auditoria e a invalidação de cache código morto. Corrigido aqui.
app.use(auditarEscritas);

app.use("/api/health", healthRoutes);
app.use("/api/auth", authRoutes);

app.use("/api/tenant", requireAuth, tenantRoutes);
app.use("/api/comitivas", requireAuth, comitivasRoutes);
app.use("/api/alertas", requireAuth, alertasRoutes);
app.use("/api/motoristas", requireAuth, motoristasRoutes);
app.use("/api/riders", requireAuth, ridersRoutes);
app.use("/api/bi", requireAuth, biRoutes);
app.use("/api/artistas", requireAuth, artistasRoutes);
app.use("/api/vindas", requireAuth, vindasRoutes);
app.use("/api/integrantes", requireAuth, integrantesRoutes);
app.use("/api/eventos", requireAuth, eventosExpansaoRoutes);
app.use("/api/eventos", requireAuth, eventosRoutes);
app.use("/api/recursos", requireAuth, recursosRoutes);
app.use("/api/catalogo", requireAuth, catalogoRoutes);
app.use("/api/notificacoes", requireAuth, notificacoesRoutes);
app.use("/api/privacidade", requireAuth, privacidadeRoutes);
app.use("/api/suporte", requireAuth, suporteRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: "rota_nao_encontrada", path: req.originalUrl });
});

// Error handler genérico
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: "erro_interno", message: err.message });
});

// Se executado localmente em desenvolvimento, inicia o servidor TCP tradicional.
// Em ambiente de produção na Vercel (serverless), a execução via porta é ignorada.
if (process.env.NODE_ENV !== "production") {
  app.listen(PORT, () => {
    console.log(`\n🟢 SGBILE API a correr em http://localhost:${PORT}`);
    console.log(`   Health check: http://localhost:${PORT}/api/health`);
    console.log(`   Tenant de demonstração: nova-era (header x-tenant-id, opcional)\n`);
  });
}

// OBRIGATÓRIO PARA A VERCEL: Exporta a aplicação Express como função serverless
export default app;