import { Router } from "express";
import { gerarBriefingPDF } from "../services/briefingPdf.service.js";

const router = Router();

function nextId(arr) {
  return arr.length ? Math.max(...arr.map((x) => x.id)) + 1 : 1;
}

// Campos que NUNCA se herdam ao duplicar — mudam obrigatoriamente com o tempo
// (ver Plano de Projeto, secção 6.3 — Lógica de Clonagem de Vinda)
const CAMPOS_REINICIADOS_NA_CLONAGEM = {
  vooChegadaNumero: "",
  vooChegadaData: null,
  vooPartidaNumero: "",
  vooPartidaData: null,
  statusVisto: "pendente",
  vistoValidade: null,
  dataShow: null,
  horaShow: null,
  hotelCheckin: null,
  hotelCheckout: null,
  statusOperacao: "planeamento",
  riderStatus: "pendente",
  custoReal: 0,
};

// GET /api/vindas?artistaId=&dataInicio=&dataFim=&status=
// Filtro combinável por artista específico e/ou período — alimenta o BI (secção 6.4 / 8.1)
router.get("/", (req, res) => {
  const { artistaId, dataInicio, dataFim, status } = req.query;
  let vindas = req.tenantData.vindas;

  if (artistaId) vindas = vindas.filter((v) => v.artistaId === Number(artistaId));
  if (dataInicio) vindas = vindas.filter((v) => v.dataShow >= dataInicio);
  if (dataFim) vindas = vindas.filter((v) => v.dataShow <= dataFim);
  if (status) vindas = vindas.filter((v) => v.statusOperacao === status);

  // Enriquecer com nome do artista para exibição direta nas tabelas/gráficos
  const enriquecidas = vindas.map((v) => {
    const artista = req.tenantData.artistas.find((a) => a.id === v.artistaId);
    const motorista = req.tenantData.motoristas.find((m) => m.id === v.motoristaId);
    return { ...v, artistaNome: artista?.nome || "Desconhecido", motoristaNome: motorista?.nome || null };
  });

  enriquecidas.sort((a, b) => new Date(b.dataShow) - new Date(a.dataShow));
  res.json(enriquecidas);
});

// GET /api/vindas/:id — detalhe completo de uma vinda
router.get("/:id", (req, res) => {
  const vinda = req.tenantData.vindas.find((v) => v.id === Number(req.params.id));
  if (!vinda) return res.status(404).json({ error: "vinda_nao_encontrada" });

  const artista = req.tenantData.artistas.find((a) => a.id === vinda.artistaId);
  const motorista = req.tenantData.motoristas.find((m) => m.id === vinda.motoristaId);
  res.json({ ...vinda, artista, motorista });
});

// POST /api/vindas — cria uma vinda nova do zero, vinculada a um artistaId existente
router.post("/", (req, res) => {
  const { artistaId } = req.body;
  if (!artistaId) {
    return res.status(400).json({ error: "payload_invalido", message: "Campo obrigatório: artistaId" });
  }
  const artista = req.tenantData.artistas.find((a) => a.id === Number(artistaId));
  if (!artista) return res.status(404).json({ error: "artista_nao_encontrado" });

  const vindas = req.tenantData.vindas;
  const nova = {
    id: nextId(vindas),
    artistaId: Number(artistaId),
    eventoNome: req.tenantData.tenant.eventoAtivo,
    statusOperacao: "planeamento",
    statusVisto: "pendente",
    riderStatus: "pendente",
    orcamentoAlocado: 0,
    custoReal: 0,
    criadoEm: new Date().toISOString(),
    ...req.body,
  };
  vindas.push(nova);
  res.status(201).json(nova);
});

// PATCH /api/vindas/:id — edita campos da vinda (voos, hotel, status, etc.)
router.patch("/:id", (req, res) => {
  const vinda = req.tenantData.vindas.find((v) => v.id === Number(req.params.id));
  if (!vinda) return res.status(404).json({ error: "vinda_nao_encontrada" });

  Object.assign(vinda, req.body, { id: vinda.id, artistaId: vinda.artistaId });
  res.json(vinda);
});

// POST /api/vindas/:id/duplicate — "Duplicar Operação" (Deep Clone)
// Ver Plano de Projeto, secção 6.3. Mantém o vínculo ao mesmo artistaId,
// herda campos estáveis (hotel, motorista, orçamento de referência) e
// limpa/reinicia os campos que mudam obrigatoriamente com o tempo.
router.post("/:id/duplicate", (req, res) => {
  const original = req.tenantData.vindas.find((v) => v.id === Number(req.params.id));
  if (!original) return res.status(404).json({ error: "vinda_nao_encontrada" });

  const vindas = req.tenantData.vindas;
  const clone = {
    ...original,
    ...CAMPOS_REINICIADOS_NA_CLONAGEM,
    id: nextId(vindas),
    eventoNome: req.tenantData.tenant.eventoAtivo,
    clonadoDe: original.id,
    criadoEm: new Date().toISOString(),
  };

  vindas.push(clone);
  res.status(201).json(clone);
});

// GET /api/vindas/:id/briefing/pdf — gera o "Plano de Acolhimento Operacional"
// Ver Plano de Projeto, secção 7 — Briefing de Acolhimento Automático.
router.get("/:id/briefing/pdf", async (req, res) => {
  const vinda = req.tenantData.vindas.find((v) => v.id === Number(req.params.id));
  if (!vinda) return res.status(404).json({ error: "vinda_nao_encontrada" });

  const artista = req.tenantData.artistas.find((a) => a.id === vinda.artistaId);
  const motorista = req.tenantData.motoristas.find((m) => m.id === vinda.motoristaId);
  const riderItens = req.tenantData.riders; // simplificação: rider geral do tenant nesta demo

  // Validação de pré-condições — o briefing não deve ser gerado com dados
  // críticos incompletos (ver caixa de destaque, secção 7.1)
  const faltam = [];
  if (!vinda.vooChegadaNumero) faltam.push("voo de chegada");
  if (!vinda.motoristaId) faltam.push("motorista atribuído");
  if (!vinda.statusVisto || vinda.statusVisto === "pendente") faltam.push("validação do visto");

  if (faltam.length > 0 && req.query.forcar !== "true") {
    return res.status(412).json({
      error: "dados_incompletos",
      message: `Não é possível gerar o briefing: faltam ${faltam.join(", ")}.`,
      faltam,
    });
  }

  try {
    const pdfBuffer = await gerarBriefingPDF({
      tenant: req.tenantData.tenant,
      artista,
      vinda,
      motorista,
      riderItens,
    });

    const nomeFicheiro = `briefing-${(artista?.nome || "artista").toLowerCase().replace(/\s+/g, "-")}-${vinda.id}.pdf`;
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename="${nomeFicheiro}"`);
    res.send(pdfBuffer);
  } catch (err) {
    console.error("Erro ao gerar briefing PDF:", err);
    res.status(500).json({ error: "erro_geracao_pdf", message: err.message });
  }
});

export default router;
