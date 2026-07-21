import { Router } from "express";

const router = Router();

function nextId(arr) {
  return arr.length ? Math.max(...arr.map((x) => x.id)) + 1 : 1;
}

// GET /api/motoristas — escala do dia
router.get("/", (req, res) => {
  res.json(req.tenantData.motoristas);
});

// GET /api/motoristas/:id
router.get("/:id", (req, res) => {
  const motorista = req.tenantData.motoristas.find((m) => m.id === Number(req.params.id));
  if (!motorista) return res.status(404).json({ error: "motorista_nao_encontrado" });
  res.json(motorista);
});

// POST /api/motoristas — cadastro completo
router.post("/", (req, res) => {
  const { nome, contacto, email, cartaConducao, veiculo, veiculoPadrao, marcaPadrao, modeloPadrao, corPadrao } = req.body;
  if (!nome || !contacto) {
    return res.status(400).json({ error: "payload_invalido", message: "Campos obrigatórios: nome, contacto" });
  }

  const motoristas = req.tenantData.motoristas;
  const novo = {
    id: nextId(motoristas),
    nome,
    contacto,
    email: email || "",
    cartaConducao: cartaConducao || "",
    veiculo: veiculo || "",
    veiculoPadrao: veiculoPadrao || "",
    marcaPadrao: marcaPadrao || "",
    modeloPadrao: modeloPadrao || "",
    corPadrao: corPadrao || "",
    transfers: 0,
    proximos: "A definir",
    estado: "aguardando",
    criadoEm: new Date().toISOString(),
  };
  motoristas.push(novo);
  res.status(201).json(novo);
});

// PATCH /api/motoristas/:id/estado — usado pela PWA
router.patch("/:id/estado", (req, res) => {
  const motorista = req.tenantData.motoristas.find((m) => m.id === Number(req.params.id));
  if (!motorista) return res.status(404).json({ error: "motorista_nao_encontrado" });

  const { estado } = req.body;
  const validos = ["em_rota", "aguardando", "atraso", "concluido"];
  if (!validos.includes(estado)) {
    return res.status(400).json({ error: "estado_invalido", validos });
  }

  motorista.estado = estado;
  res.json(motorista);
});

// PATCH /api/motoristas/:id
router.patch("/:id", (req, res) => {
  const motorista = req.tenantData.motoristas.find((m) => m.id === Number(req.params.id));
  if (!motorista) return res.status(404).json({ error: "motorista_nao_encontrado" });
  Object.assign(motorista, req.body, { id: motorista.id });
  res.json(motorista);
});

export default router;
