import { Router } from "express";

const router = Router();

const PAISES = [
  "Moçambique", "Angola", "África do Sul", "Cabo Verde", "Guiné-Bissau", "São Tomé e Príncipe",
  "Portugal", "Brasil", "Namíbia", "Zimbabwe", "Zâmbia", "Malawi", "Tanzânia", "Quénia",
  "Nigéria", "Gana", "Senegal", "Costa do Marfim", "Camarões", "RD Congo", "Ruanda", "Uganda",
  "Espanha", "França", "Itália", "Alemanha", "Reino Unido", "Bélgica", "Países Baixos",
  "Suíça", "Suécia", "Noruega", "Polónia", "Grécia", "Turquia", "Outro",
];

function nextId(arr) {
  return arr.length ? Math.max(...arr.map((x) => x.id)) + 1 : 1;
}

function sincronizarIntegranteArtista(tenantData, artista) {
  const lista = tenantData.integrantes || (tenantData.integrantes = []);
  let integ = lista.find((i) => i.artistaId === artista.id);
  if (integ) {
    integ.nome = artista.nome;
    integ.nacionalidade = artista.nacionalidade;
    integ.contacto = artista.contactoManager || integ.contacto;
    return integ;
  }
  integ = {
    id: nextId(lista),
    nome: artista.nome,
    tipoIntegrante: "ARTISTA",
    nacionalidade: artista.nacionalidade,
    contacto: artista.contactoManager || "",
    email: "",
    descricao: artista.tipoParticipante || "Artista",
    artistaId: artista.id,
    criadoEm: new Date().toISOString(),
  };
  lista.push(integ);
  return integ;
}

router.get("/paises", (_req, res) => {
  res.json(PAISES);
});

router.get("/hoteis", (req, res) => {
  res.json(req.tenantData.hoteis || []);
});

router.post("/hoteis", (req, res) => {
  const { nome, localizacao, contacto } = req.body;
  if (!nome) return res.status(400).json({ error: "payload_invalido", message: "nome obrigatório" });
  const hoteis = req.tenantData.hoteis || (req.tenantData.hoteis = []);
  const novo = { id: nextId(hoteis), nome, localizacao: localizacao || "", contacto: contacto || "" };
  hoteis.push(novo);
  res.status(201).json(novo);
});

router.get("/", (req, res) => {
  const { busca } = req.query;
  let artistas = req.tenantData.artistas;

  if (busca) {
    const termo = String(busca).toLowerCase();
    artistas = artistas.filter((a) => a.nome.toLowerCase().includes(termo));
  }

  const comContagem = artistas.map((a) => ({
    ...a,
    totalVindas: req.tenantData.vindas.filter((v) => v.artistaId === a.id).length,
    exterior: a.nacionalidade !== "Moçambique",
  }));

  res.json(comContagem);
});

router.get("/:id", (req, res) => {
  if (req.params.id === "paises" || req.params.id === "hoteis") return;
  const artista = req.tenantData.artistas.find((a) => a.id === Number(req.params.id));
  if (!artista) return res.status(404).json({ error: "artista_nao_encontrado" });
  const integrante = (req.tenantData.integrantes || []).find((i) => i.artistaId === artista.id);
  res.json({ ...artista, integranteId: integrante?.id || null, exterior: artista.nacionalidade !== "Moçambique" });
});

router.post("/", (req, res) => {
  const {
    nome, nacionalidade, genero, tipoParticipante, contactoManager,
    restricoesAlimentares, dadosMedicosRestricoes, atributosDinamicos,
    passaporteNumero, vistoNumero, vistoValidade, trazBanda, materiaisTrazidos,
  } = req.body;

  if (!nome) {
    return res.status(400).json({ error: "payload_invalido", message: "Campo obrigatório: nome" });
  }

  const artistas = req.tenantData.artistas;
  const novo = {
    id: nextId(artistas),
    nome,
    nacionalidade: nacionalidade || "Moçambique",
    genero: genero || "Não especificado",
    tipoParticipante: tipoParticipante || "Artista",
    contactoManager: contactoManager || "",
    restricoesAlimentares: restricoesAlimentares || "Sem restrições registadas",
    dadosMedicosRestricoes: dadosMedicosRestricoes || "Nenhuma condição registada",
    atributosDinamicos: atributosDinamicos || {},
    passaporteNumero: passaporteNumero || "",
    vistoNumero: vistoNumero || "",
    vistoValidade: vistoValidade || null,
    trazBanda: Boolean(trazBanda),
    materiaisTrazidos: materiaisTrazidos || "",
    exterior: (nacionalidade || "Moçambique") !== "Moçambique",
    criadoEm: new Date().toISOString(),
  };
  artistas.push(novo);
  const integrante = sincronizarIntegranteArtista(req.tenantData, novo);
  res.status(201).json({ ...novo, integranteId: integrante.id });
});

router.patch("/:id", (req, res) => {
  const artista = req.tenantData.artistas.find((a) => a.id === Number(req.params.id));
  if (!artista) return res.status(404).json({ error: "artista_nao_encontrado" });

  Object.assign(artista, req.body, { id: artista.id });
  artista.exterior = artista.nacionalidade !== "Moçambique";
  sincronizarIntegranteArtista(req.tenantData, artista);
  res.json(artista);
});

router.get("/:id/vindas", (req, res) => {
  const artistaId = Number(req.params.id);
  const artista = req.tenantData.artistas.find((a) => a.id === artistaId);
  if (!artista) return res.status(404).json({ error: "artista_nao_encontrado" });

  const { dataInicio, dataFim } = req.query;
  let vindas = req.tenantData.vindas.filter((v) => v.artistaId === artistaId);

  if (dataInicio) vindas = vindas.filter((v) => v.dataShow >= dataInicio);
  if (dataFim) vindas = vindas.filter((v) => v.dataShow <= dataFim);

  vindas.sort((a, b) => new Date(b.dataShow) - new Date(a.dataShow));
  res.json(vindas);
});

// GET /api/artistas/:id/cronograma/:vindaId
router.get("/:id/cronograma/:vindaId", (req, res) => {
  const vinda = req.tenantData.vindas.find((v) => v.id === Number(req.params.vindaId) && v.artistaId === Number(req.params.id));
  if (!vinda) return res.status(404).json({ error: "vinda_nao_encontrada" });
  const artista = req.tenantData.artistas.find((a) => a.id === vinda.artistaId);
  res.json({
    artista: { id: artista?.id, nome: artista?.nome },
    vinda: { id: vinda.id, eventoNome: vinda.eventoNome, dataShow: vinda.dataShow },
    cronograma: vinda.cronogramaArtista || [],
    hotel: vinda.hotelNome,
    horaMotoristaHotel: vinda.horaMotoristaHotel,
  });
});

// PUT /api/artistas/:id/vindas/:vindaId/cronograma
router.put("/:id/vindas/:vindaId/cronograma", (req, res) => {
  const vinda = req.tenantData.vindas.find((v) => v.id === Number(req.params.vindaId) && v.artistaId === Number(req.params.id));
  if (!vinda) return res.status(404).json({ error: "vinda_nao_encontrada" });
  vinda.cronogramaArtista = req.body.cronograma || req.body;
  res.json(vinda);
});

// POST /api/artistas/:id/vindas/:vindaId/confirmar-chegada
router.post("/:id/vindas/:vindaId/confirmar-chegada", (req, res) => {
  const vinda = req.tenantData.vindas.find((v) => v.id === Number(req.params.vindaId) && v.artistaId === Number(req.params.id));
  if (!vinda) return res.status(404).json({ error: "vinda_nao_encontrada" });

  const { confirmado } = req.body;
  vinda.artistaConfirmadoChegada = confirmado !== false;
  if (vinda.artistaConfirmadoChegada) {
    vinda.statusOperacao = "em_curso";
    vinda.confirmadoChegadaEm = new Date().toISOString();
  }
  res.json(vinda);
});

export default router;
