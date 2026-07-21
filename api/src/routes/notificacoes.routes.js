import { Router } from "express";
import { gerarNotificacoes } from "../services/notificacoes.service.js";

const router = Router();

router.get("/", (req, res) => {
  const notificacoes = gerarNotificacoes(req.tenantData);
  res.json({
    total: notificacoes.length,
    naoLidas: notificacoes.filter((n) => !n.lida).length,
    notificacoes,
  });
});

export default router;
