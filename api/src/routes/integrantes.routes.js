import { Router } from "express";

const router = Router();

function nextId(arr) {
  return arr.length ? Math.max(...arr.map((x) => x.id)) + 1 : 1;
}

function listarIntegrantesComArtistas(tenantData, busca) {
  const base = [...(tenantData.integrantes || [])];
  const idsArtistas = new Set(base.filter((i) => i.artistaId).map((i) => i.artistaId));

  (tenantData.artistas || []).forEach((a) => {
    if (!idsArtistas.has(a.id)) {
      base.push({
        id: `artista-${a.id}`,
        nome: a.nome,
        tipoIntegrante: "ARTISTA",
        nacionalidade: a.nacionalidade,
        contacto: a.contactoManager || "",
        email: "",
        descricao: a.tipoParticipante || "Artista",
        artistaId: a.id,
        origem: "artista",
      });
    }
  });

  let lista = base.map((i) => ({
    ...i,
    id: typeof i.id === "string" ? i.id : i.id,
    integranteId: typeof i.id === "number" ? i.id : null,
  }));

  if (busca) {
    const termo = String(busca).toLowerCase();
    lista = lista.filter((i) => i.nome.toLowerCase().includes(termo));
  }

  return lista.map((i) => {
    if (typeof i.id === "string" && i.id.startsWith("artista-")) {
      return { ...i, id: i.artistaId, _virtual: true };
    }
    return i;
  });
}

router.get("/", (req, res) => {
  const { busca } = req.query;
  res.json(listarIntegrantesComArtistas(req.tenantData, busca));
});

router.get("/:id", (req, res) => {
  const item = (req.tenantData.integrantes || []).find((i) => i.id === Number(req.params.id));
  if (!item) return res.status(404).json({ error: "integrante_nao_encontrado" });
  res.json(item);
});

router.post("/", (req, res) => {
  const { nome, tipoIntegrante, nacionalidade, contacto, email, descricao, artistaId } = req.body;
  if (!nome) {
    return res.status(400).json({ error: "payload_invalido", message: "Campo obrigatório: nome" });
  }

  const lista = req.tenantData.integrantes || (req.tenantData.integrantes = []);
  const novo = {
    id: nextId(lista),
    nome,
    tipoIntegrante: tipoIntegrante || "STAKEHOLDER",
    nacionalidade: nacionalidade || "Não especificado",
    contacto: contacto || "",
    email: email || "",
    descricao: descricao || "",
    artistaId: artistaId ? Number(artistaId) : null,
    criadoEm: new Date().toISOString(),
  };
  lista.push(novo);
  res.status(201).json(novo);
});

router.patch("/:id", (req, res) => {
  const item = (req.tenantData.integrantes || []).find((i) => i.id === Number(req.params.id));
  if (!item) return res.status(404).json({ error: "integrante_nao_encontrado" });
  Object.assign(item, req.body, { id: item.id });
  res.json(item);
});

export default router;
