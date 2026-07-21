import { Router } from "express";
import { validate, schemas } from "../middleware/validate.js";

const router = Router();

function nextId(arr) {
  return arr.length ? Math.max(...arr.map((x) => x.id)) + 1 : 1;
}

router.get("/", (req, res) => {
  res.json(req.tenantData.comitivas || []);
});

router.get("/:id", (req, res) => {
  const comitiva = (req.tenantData.comitivas || []).find((c) => c.id === Number(req.params.id));
  if (!comitiva) return res.status(404).json({ error: "comitiva_nao_encontrada" });
  res.json(comitiva);
});

router.post("/", validate(schemas.criarComitiva), (req, res) => {
  const {
    nome, origem, membros, tipo, chegada, eventoId, horaChegadaPrevista,
    origemViagem, papeis, stakeholders, descricao,
  } = req.body;

  const comitivas = req.tenantData.comitivas || (req.tenantData.comitivas = []);
  const novo = {
    id: nextId(comitivas),
    nome,
    origem: origem || "Não especificado",
    origemViagem: origemViagem || origem || "",
    membros: Number(membros) || 1,
    tipo,
    papeis: Array.isArray(papeis) ? papeis : (papeis ? String(papeis).split(",").map((p) => p.trim()) : []),
    stakeholders: Array.isArray(stakeholders) ? stakeholders : (stakeholders ? String(stakeholders).split(",").map((s) => s.trim()) : []),
    horaChegadaPrevista: horaChegadaPrevista || chegada || null,
    chegada: chegada || horaChegadaPrevista || null,
    eventoId: eventoId ? Number(eventoId) : null,
    estado: "ok",
    confirmada: false,
    descricao: descricao || "",
    criadoEm: new Date().toISOString(),
  };
  comitivas.push(novo);
  res.status(201).json(novo);
});

router.patch("/:id", (req, res) => {
  const comitiva = (req.tenantData.comitivas || []).find((c) => c.id === Number(req.params.id));
  if (!comitiva) return res.status(404).json({ error: "comitiva_nao_encontrada" });
  Object.assign(comitiva, req.body, { id: comitiva.id });
  res.json(comitiva);
});

// POST /api/comitivas/:id/confirmar — confirma comitiva realizada e regista vinda do artista
router.post("/:id/confirmar", (req, res) => {
  const comitiva = (req.tenantData.comitivas || []).find((c) => c.id === Number(req.params.id));
  if (!comitiva) return res.status(404).json({ error: "comitiva_nao_encontrada" });

  comitiva.confirmada = true;
  comitiva.estado = "ok";
  comitiva.confirmadaEm = new Date().toISOString();

  const { artistaId, eventoId } = req.body;
  let vindaCriada = null;

  if (artistaId) {
    const artista = req.tenantData.artistas.find((a) => a.id === Number(artistaId));
    if (artista) {
      const vindas = req.tenantData.vindas;
      const evento = eventoId
        ? req.tenantData.eventos.find((e) => e.id === Number(eventoId))
        : req.tenantData.eventos.find((e) => e.id === comitiva.eventoId);

      vindaCriada = {
        id: nextId(vindas),
        artistaId: Number(artistaId),
        eventoId: evento?.id || comitiva.eventoId || null,
        eventoNome: evento?.nome || req.tenantData.tenant.eventoAtivo,
        dataShow: comitiva.horaChegadaPrevista ? String(comitiva.horaChegadaPrevista).slice(0, 10) : null,
        statusOperacao: "planeamento",
        statusVisto: artista.nacionalidade === "Moçambique" ? "verde" : "pendente",
        riderStatus: "pendente",
        artistaConfirmadoChegada: false,
        comitivaId: comitiva.id,
        orcamentoAlocado: 0,
        custoReal: 0,
        criadoEm: new Date().toISOString(),
      };
      vindas.push(vindaCriada);
    }
  }

  res.json({ comitiva, vinda: vindaCriada });
});

export default router;
