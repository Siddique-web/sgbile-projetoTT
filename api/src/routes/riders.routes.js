import { Router } from "express";

const router = Router();

// GET /api/riders — checklist completo, agrupável por categoria no cliente
router.get("/", (req, res) => {
  res.json(req.tenantData.riders);
});

// PATCH /api/riders/:id — fornecedor confirma/atualiza um item do rider
router.patch("/:id", (req, res) => {
  const item = req.tenantData.riders.find((r) => r.id === Number(req.params.id));
  if (!item) return res.status(404).json({ error: "item_nao_encontrado" });

  const { estado } = req.body;
  const validos = ["pendente", "em_preparacao", "confirmado"];
  if (!validos.includes(estado)) {
    return res.status(400).json({ error: "estado_invalido", validos });
  }

  item.estado = estado;
  res.json(item);
});

export default router;
