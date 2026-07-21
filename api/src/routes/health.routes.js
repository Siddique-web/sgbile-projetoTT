import { Router } from "express";
import os from "node:os";
import fs from "node:fs/promises";
import { pingBaseDados } from "../db/mysqlPool.js";
import { statusDisjuntorExcel } from "../services/excelExport.service.js";
import { statusDisjuntorPdf } from "../services/pdfExecutivo.service.js";

const router = Router();

/** Mede o atraso do event loop — se o Node estiver sobrecarregado com trabalho síncrono/bloqueante, este valor sobe. */
function medirEventLoopLag() {
  return new Promise((resolve) => {
    const inicio = performance.now();
    setImmediate(() => resolve(Math.round((performance.now() - inicio) * 100) / 100));
  });
}

async function verificarSistemaFicheiros() {
  try {
    const inicio = performance.now();
    await fs.access(process.cwd());
    return { ok: true, latenciaMs: Math.round(performance.now() - inicio) };
  } catch (err) {
    return { ok: false, erro: err.message };
  }
}

// LIMIARES — acima disto, o serviço é considerado degradado (não necessariamente "down").
const LIMIARES = {
  eventLoopLagMs: 100,
  memoriaUsadaPercent: 90,
  cpuLoadAvg1min: os.cpus().length * 1.5, // acima de 1.5x o nº de núcleos = sobrecarregado
  dbLatenciaMs: 200,
};

router.get("/", async (req, res) => {
  const inicioTotal = performance.now();

  const [eventLoopLagMs, fsCheck, dbCheck] = await Promise.all([
    medirEventLoopLag(),
    verificarSistemaFicheiros(),
    process.env.MYSQL_HOST ? pingBaseDados() : Promise.resolve({ ok: true, latenciaMs: 0, nota: "MySQL não configurado — a usar armazenamento em memória (protótipo)" }),
  ]);

  const memTotal = os.totalmem();
  const memLivre = os.freemem();
  const memUsadaPercent = Math.round(((memTotal - memLivre) / memTotal) * 100);
  const memProcessoMB = Math.round(process.memoryUsage().rss / 1024 / 1024);
  const loadAvg = os.loadavg();

  const problemas = [];
  if (eventLoopLagMs > LIMIARES.eventLoopLagMs) problemas.push(`event_loop_lag_alto (${eventLoopLagMs}ms)`);
  if (memUsadaPercent > LIMIARES.memoriaUsadaPercent) problemas.push(`memoria_sistema_critica (${memUsadaPercent}%)`);
  if (loadAvg[0] > LIMIARES.cpuLoadAvg1min) problemas.push(`cpu_sobrecarregada (load ${loadAvg[0].toFixed(2)})`);
  if (!dbCheck.ok) problemas.push("base_de_dados_inacessivel");
  else if (dbCheck.latenciaMs > LIMIARES.dbLatenciaMs) problemas.push(`base_de_dados_lenta (${dbCheck.latenciaMs}ms)`);
  if (!fsCheck.ok) problemas.push("sistema_ficheiros_inacessivel");

  const disjuntores = [statusDisjuntorExcel(), statusDisjuntorPdf()];
  disjuntores.forEach((d) => {
    if (d.estado === "ABERTO") problemas.push(`disjuntor_${d.nome}_aberto`);
  });

  const status = problemas.length === 0 ? "saudavel" : problemas.length <= 1 ? "degradado" : "critico";
  const httpStatus = status === "critico" ? 503 : 200;

  if (status !== "saudavel") {
    // Em produção, isto é o ponto de integração com alertas reais
    // (PagerDuty, Slack webhook, SMS) — ver Plano de Projeto "fila de
    // mensagens" nos próximos passos. Por agora, regista no log do servidor
    // de forma bem visível.
    console.warn(`⚠️  Health check ${status.toUpperCase()}:`, problemas.join(", "));
  }

  res.status(httpStatus).json({
    status,
    problemas,
    tempoRespostaMs: Math.round(performance.now() - inicioTotal),
    timestamp: new Date().toISOString(),
    detalhe: {
      eventLoop: { lagMs: eventLoopLagMs, limiarMs: LIMIARES.eventLoopLagMs },
      memoria: { sistemaUsadaPercent: memUsadaPercent, processoRssMB: memProcessoMB, limiarPercent: LIMIARES.memoriaUsadaPercent },
      cpu: { loadAvg1min: loadAvg[0], loadAvg5min: loadAvg[1], loadAvg15min: loadAvg[2], nucleos: os.cpus().length },
      baseDados: dbCheck,
      sistemaFicheiros: fsCheck,
      circuitBreakers: disjuntores,
      uptimeProcessoSegundos: Math.round(process.uptime()),
    },
  });
});

export default router;
