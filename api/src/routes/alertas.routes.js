import { Router } from "express";
import { gerarAlertasPreditivos } from "../services/alertasPreditivos.service.js";

const router = Router();

// Junta os alertas manuais (legado/demo) com os alertas preditivos gerados
// em tempo real a cada requisição — o motor nunca fica "desatualizado"
// porque recalcula sempre a partir dos dados atuais do tenant.
function listaCompleta(tenantData) {
  const manuais = (tenantData.alertas || []).map((a) => ({ origem: "manual", categoria: "manual", ...a }));
  const preditivos = gerarAlertasPreditivos(tenantData);
  return [...preditivos, ...manuais];
}

// GET /api/alertas?estado=vermelho&tipo=&categoria= — lista alertas, com filtros
router.get("/", (req, res) => {
  const { estado, tipo, categoria } = req.query;
  let alertas = listaCompleta(req.tenantData);

  if (estado) alertas = alertas.filter((a) => a.estado === estado);
  if (tipo) alertas = alertas.filter((a) => a.tipo?.toLowerCase() === String(tipo).toLowerCase());
  if (categoria) alertas = alertas.filter((a) => a.categoria === categoria);

  res.json(alertas);
});

// GET /api/alertas/resumo — contagem por estado e por categoria (KPIs)
router.get("/resumo", (req, res) => {
  const alertas = listaCompleta(req.tenantData);
  const porEstado = alertas.reduce(
    (acc, a) => {
      acc[a.estado] = (acc[a.estado] || 0) + 1;
      return acc;
    },
    { verde: 0, amarelo: 0, vermelho: 0 }
  );
  const porCategoria = alertas.reduce((acc, a) => {
    acc[a.categoria] = (acc[a.categoria] || 0) + 1;
    return acc;
  }, {});
  res.json({ ...porEstado, total: alertas.length, porCategoria });
});

// GET /api/alertas/preditivos — só os alertas gerados pelo motor (sem os manuais/demo)
router.get("/preditivos", (req, res) => {
  res.json(gerarAlertasPreditivos(req.tenantData));
});

// POST /api/alertas/resolver — corrige o dado de origem de um alerta preditivo
// (confirmar recebimento, chegada de artista, visto, relatório de parceiro, viagem)
router.post("/resolver", (req, res) => {
  const { acao, refId, eventoId, parceiroId } = req.body;
  if (!acao) return res.status(400).json({ error: "payload_invalido", message: "Campo obrigatório: acao" });

  const td = req.tenantData;

  switch (acao) {
    case "confirmar_recebimento": {
      const item = [...(td.eventoRecursosAlocados || []), ...(td.checklistEventoRecursos || [])]
        .find((r) => r.id === Number(refId));
      if (!item) return res.status(404).json({ error: "recurso_nao_encontrado" });
      item.confirmadoRecebimento = true;
      item.quantidadeEntregue = item.quantidadeNecessaria || item.quantidadeEntregue || 1;
      item.statusSemaforo = "verde";
      return res.json({ ok: true, item, mensagem: "Recebimento confirmado." });
    }
    case "confirmar_chegada": {
      const vinda = (td.vindas || []).find((v) => v.id === Number(refId));
      if (!vinda) return res.status(404).json({ error: "vinda_nao_encontrada" });
      vinda.artistaConfirmadoChegada = true;
      vinda.statusOperacao = "em_curso";
      return res.json({ ok: true, vinda, mensagem: "Chegada do artista confirmada." });
    }
    case "validar_visto": {
      const vinda = (td.vindas || []).find((v) => v.id === Number(refId));
      if (!vinda) return res.status(404).json({ error: "vinda_nao_encontrada" });
      vinda.statusVisto = "verde";
      return res.json({ ok: true, vinda, mensagem: "Visto validado com sucesso." });
    }
    case "submeter_relatorio_parceiro": {
      const parceiro = (td.eventoParceiros || []).find((p) => p.id === Number(parceiroId || refId));
      if (!parceiro) return res.status(404).json({ error: "parceiro_nao_encontrado" });
      parceiro.relatorioSubmetido = true;
      parceiro.submetidoEm = new Date().toISOString();
      return res.json({ ok: true, parceiro, mensagem: "Relatório do parceiro registado." });
    }
    case "iniciar_viagem": {
      const aloc = (td.eventoMotoristasAlocacao || []).find((m) => m.id === Number(refId));
      if (!aloc) return res.status(404).json({ error: "alocacao_nao_encontrada" });
      aloc.statusViagem = "em_rota";
      const mot = (td.motoristas || []).find((m) => m.id === aloc.motoristaId);
      if (mot) mot.estado = "em_rota";
      return res.json({ ok: true, aloc, mensagem: "Viagem iniciada." });
    }
    case "concluir_viagem": {
      const aloc = (td.eventoMotoristasAlocacao || []).find((m) => m.id === Number(refId));
      if (!aloc) return res.status(404).json({ error: "alocacao_nao_encontrada" });
      aloc.statusViagem = "concluido";
      aloc.horaChegadaReal = new Date().toISOString();
      return res.json({ ok: true, aloc, mensagem: "Viagem concluída." });
    }
    case "confirmar_rider": {
      const rider = (td.riders || []).find((r) => r.id === Number(refId));
      if (!rider) return res.status(404).json({ error: "rider_nao_encontrado" });
      rider.estado = "confirmado";
      return res.json({ ok: true, rider, mensagem: "Item de rider confirmado." });
    }
    default:
      return res.status(400).json({ error: "acao_desconhecida", acoes: ["confirmar_recebimento", "confirmar_chegada", "validar_visto", "submeter_relatorio_parceiro", "iniciar_viagem", "concluir_viagem", "confirmar_rider"] });
  }
});

// PATCH /api/alertas/:id — atualiza o estado de um alerta manual (ex: ao resolver)
router.patch("/:id", (req, res) => {
  const alerta = req.tenantData.alertas.find((a) => a.id === Number(req.params.id));
  if (!alerta) {
    return res.status(409).json({
      error: "alerta_preditivo_nao_editavel",
      message: "Este alerta é calculado em tempo real. Use o botão de confirmação ou POST /api/alertas/resolver.",
    });
  }

  const { estado, prazo } = req.body;
  if (estado) alerta.estado = estado;
  if (prazo) alerta.prazo = prazo;

  res.json(alerta);
});

export default router;
