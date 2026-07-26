import "dotenv/config";
import path from "path";
import { fileURLToPath } from "url";

import express from "express";
import cors from "cors";

import { validarSegredosCriticos, securityConfig } from "./config/security.config.js";
import { helmetMiddleware, sanitizeInputs } from "./middleware/security.js";
import { rateLimitPorMetodo } from "./middleware/rateLimiter.js";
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

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 4000;

app.set("trust proxy", 1);

// 1. Configuração Robusta de CORS
const corsOptions = {
  origin: securityConfig.corsOrigin || true,
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "x-tenant-id"]
};

app.use(cors(corsOptions));
app.options("*", cors(corsOptions));

app.use(helmetMiddleware);
app.use(express.json({ limit: "2mb" }));
app.use(sanitizeInputs);
app.use(rateLimitPorMetodo);

app.locals.auditLog = auditLog;

// Logger simples
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} ${req.method} ${req.originalUrl}`);
  next();
});

// Middleware de auditoria
app.use(auditarEscritas);

// ✅ SERVIR ARQUIVOS ESTÁTICOS (Frontend)
// Procura pela pasta 'public' ou 'dist' (ajuste conforme sua estrutura)
const publicPath = path.join(__dirname, "../../public");
const distPath = path.join(__dirname, "../../dist");

// Tenta servir de 'dist' (build do frontend) primeiro, depois 'public'
if (process.env.NODE_ENV === "production" || process.env.VERCEL) {
  app.use(express.static(distPath));
} else {
  app.use(express.static(publicPath));
  app.use(express.static(distPath));
}

// Rotas Públicas
app.use("/api/health", healthRoutes);
app.use("/api/auth", authRoutes);

// Rotas Protegidas (Requerem Autenticação)
app.use("/api/tenant", requireAuth, tenantRoutes);
app.use("/api/comitivas", requireAuth, comitivasRoutes);
app.use("/api/alertas", requireAuth, alertasRoutes);
app.use("/api/motoristas", requireAuth, motoristasRoutes);
app.use("/api/riders", requireAuth, ridersRoutes);
app.use("/api/bi", requireAuth, biRoutes);
app.use("/api/artistas", requireAuth, artistasRoutes);
app.use("/api/vindas", requireAuth, vindasRoutes);
app.use("/api/integrantes", requireAuth, integrantesRoutes);

// Unificação de rotas de eventos
app.use("/api/eventos/expansao", requireAuth, eventosExpansaoRoutes);
app.use("/api/eventos", requireAuth, eventosRoutes);

app.use("/api/recursos", requireAuth, recursosRoutes);
app.use("/api/catalogo", requireAuth, catalogoRoutes);
app.use("/api/notificacoes", requireAuth, notificacoesRoutes);
app.use("/api/privacidade", requireAuth, privacidadeRoutes);
app.use("/api/suporte", requireAuth, suporteRoutes);

// ✅ SPA Fallback - Redireciona rotas desconhecidas para index.html
// Isto permite que o frontend gerenecie rotas client-side
app.get("*", (req, res) => {
  // Se for requisição de API, retorna 404
  if (req.originalUrl.startsWith("/api/")) {
    return res.status(404).json({ error: "rota_nao_encontrada", path: req.originalUrl });
  }
  
  // Caso contrário, serve o index.html (para SPAs)
  const indexPath = process.env.VERCEL 
    ? path.join(distPath, "index.html")
    : path.join(publicPath, "index.html");
  
  res.sendFile(indexPath, (err) => {
    if (err) {
      res.status(404).json({ error: "rota_nao_encontrada", path: req.originalUrl });
    }
  });
});

// Handler de Erros do Servidor
app.use((err, req, res, next) => {
  console.error("Erro no Servidor:", err);
  res.status(500).json({ error: "erro_interno", message: err.message });
});

// Inicia o servidor TCP apenas se NÃO estiver no ambiente serverless da Vercel
if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`\n🟢 SGBILE API a correr em http://localhost:${PORT}`);
    console.log(`   Health check: http://localhost:${PORT}/api/health\n`);
  });
}

export default app;