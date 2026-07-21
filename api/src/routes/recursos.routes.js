import { Router } from "express";

const router = Router();

function nextId(arr) {
  return arr.length ? Math.max(...arr.map((x) => x.id)) + 1 : 1;
}

// GET /api/recursos?categoria= — catálogo de recursos/ferramentas do tenant
router.get("/", (req, res) => {
  const { categoria } = req.query;
  let recursos = req.tenantData.recursosFerramentas;
  if (categoria) recursos = recursos.filter((r) => r.categoria === categoria);
  res.json(recursos);
});

// POST /api/recursos — adiciona um novo item ao catálogo (ex: novo equipamento comprado)
router.post("/", (req, res) => {
  const { nomeItem, categoria, stockDisponivel } = req.body;
  if (!nomeItem || !categoria) {
    return res.status(400).json({ error: "payload_invalido", message: "Campos obrigatórios: nomeItem, categoria" });
  }
  const recursos = req.tenantData.recursosFerramentas;
  const novo = { id: nextId(recursos), nomeItem, categoria, stockDisponivel: stockDisponivel || 0 };
  recursos.push(novo);
  res.status(201).json(novo);
});

// POST /api/eventos/:eventoId/checklist — adiciona manualmente um recurso ao checklist de um evento
// (montado separadamente do router de eventos para manter responsabilidades isoladas:
// este router cuida do pivot evento<->recurso, eventos.routes.js cuida do evento em si)
router.post("/checklist/:eventoId", (req, res) => {
  const eventoId = Number(req.params.eventoId);
  const evento = req.tenantData.eventos.find((e) => e.id === eventoId);
  if (!evento) return res.status(404).json({ error: "evento_nao_encontrado" });

  const { recursoId, quantidadeNecessaria } = req.body;
  const recurso = req.tenantData.recursosFerramentas.find((r) => r.id === Number(recursoId));
  if (!recurso) return res.status(404).json({ error: "recurso_nao_encontrado" });

  const checklist = req.tenantData.checklistEventoRecursos;
  const novoItem = {
    id: nextId(checklist),
    eventoId,
    recursoId: recurso.id,
    quantidadeNecessaria: quantidadeNecessaria || 1,
    quantidadeEntregue: 0,
    statusSemaforo: "pendente",
  };
  checklist.push(novoItem);
  res.status(201).json({ ...novoItem, recurso });
});

// PATCH /api/recursos/checklist/:itemId — atualiza quantidade entregue / status do semáforo
// Regra de negócio: o semáforo deriva da proporção entregue/necessária,
// mas pode também ser forçado manualmente (ex: fornecedor confirma sem stock físico ainda contado).
router.patch("/checklist/:itemId", (req, res) => {
  const item = req.tenantData.checklistEventoRecursos.find((c) => c.id === Number(req.params.itemId));
  if (!item) return res.status(404).json({ error: "item_checklist_nao_encontrado" });

  const { quantidadeEntregue, statusSemaforo } = req.body;
  if (quantidadeEntregue !== undefined) {
    item.quantidadeEntregue = quantidadeEntregue;
    if (!statusSemaforo) {
      const pct = item.quantidadeNecessaria ? quantidadeEntregue / item.quantidadeNecessaria : 0;
      item.statusSemaforo = pct >= 1 ? "verde" : pct > 0 ? "amarelo" : "pendente";
    }
  }
  if (statusSemaforo) item.statusSemaforo = statusSemaforo;

  res.json(item);
});

// GET /api/recursos/compras?eventoId=&recursoId= — histórico de compras de
// material feitas dentro da gestão de recursos de um evento. É "o outro
// lugar" onde se pode confirmar quanto foi gasto, em quê, e para qual
// evento — mesmo que o material já tenha sido reutilizado depois noutros
// eventos (a ligação aqui é só histórica/contabilística).
router.get("/compras", (req, res) => {
  const { eventoId, recursoId } = req.query;
  let compras = req.tenantData.comprasMaterial || [];

  if (eventoId) compras = compras.filter((c) => c.eventoId === Number(eventoId));
  if (recursoId) compras = compras.filter((c) => c.recursoId === Number(recursoId));

  const enriquecidas = compras
    .map((c) => ({
      ...c,
      evento: req.tenantData.eventos.find((e) => e.id === c.eventoId) || null,
    }))
    .sort((a, b) => new Date(b.dataCompra) - new Date(a.dataCompra));

  res.json(enriquecidas);
});

export default router;
