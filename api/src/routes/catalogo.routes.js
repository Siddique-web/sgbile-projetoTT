import { Router } from "express";
import {
  TIPOS_EVENTO,
  TIPOS_INTEGRANTE_PADRAO,
  UNIDADES_COBRANCA,
  MODALIDADES_REMUNERACAO,
  FUNCOES_MOTORISTA,
  getTemplateMateriais,
  getTemplateIntegrantes,
  mergeTiposComPersonalizacao,
} from "../data/tiposEventoCatalogo.js";

const router = Router();

function nextId(arr) {
  return arr.length ? Math.max(...arr.map((x) => x.id)) + 1 : 1;
}

// GET /api/catalogo — tipos de evento, templates e personalização do tenant
router.get("/", (req, res) => {
  const cat = req.tenantData.catalogoPersonalizacao || {};
  res.json({
    tiposEvento: mergeTiposComPersonalizacao(req.tenantData),
    tiposIntegrante: [...TIPOS_INTEGRANTE_PADRAO, ...(cat.tiposIntegranteCustom || [])],
    unidadesCobranca: UNIDADES_COBRANCA,
    modalidadesRemuneracao: MODALIDADES_REMUNERACAO,
    categoriasRecursos: [
      ...new Set([
        ...TIPOS_EVENTO.flatMap((t) => t.categoriasRecursosSugeridas),
        ...(cat.categoriasRecursosCustom || []),
      ]),
    ],
    itensTemplateCustom: cat.itensTemplateCustom || [],
    funcoesMotorista: FUNCOES_MOTORISTA,
  });
});

// GET /api/catalogo/templates/:tipoEvento
router.get("/templates/:tipoEvento", (req, res) => {
  const tipo = req.params.tipoEvento;
  const custom = req.tenantData.catalogoPersonalizacao?.itensTemplateCustom || [];
  res.json({
    tipoEvento: tipo,
    materiais: getTemplateMateriais(tipo, custom),
    integrantes: getTemplateIntegrantes(tipo),
  });
});

// POST /api/catalogo/categorias — adiciona categoria personalizada
router.post("/categorias", (req, res) => {
  const { nome } = req.body;
  if (!nome) return res.status(400).json({ error: "payload_invalido", message: "nome obrigatório" });
  const cat = req.tenantData.catalogoPersonalizacao || (req.tenantData.catalogoPersonalizacao = {});
  if (!cat.categoriasRecursosCustom) cat.categoriasRecursosCustom = [];
  if (!cat.categoriasRecursosCustom.includes(nome)) cat.categoriasRecursosCustom.push(nome);
  res.status(201).json({ categoriasRecursosCustom: cat.categoriasRecursosCustom });
});

// POST /api/catalogo/tipos-integrante
router.post("/tipos-integrante", (req, res) => {
  const { nome } = req.body;
  if (!nome) return res.status(400).json({ error: "payload_invalido" });
  const cat = req.tenantData.catalogoPersonalizacao || (req.tenantData.catalogoPersonalizacao = {});
  if (!cat.tiposIntegranteCustom) cat.tiposIntegranteCustom = [];
  const valor = String(nome).toUpperCase().replace(/\s+/g, "_");
  if (!cat.tiposIntegranteCustom.includes(valor)) cat.tiposIntegranteCustom.push(valor);
  res.status(201).json({ tiposIntegranteCustom: cat.tiposIntegranteCustom });
});

// POST /api/catalogo/itens-template — template reutilizável personalizado
router.post("/itens-template", (req, res) => {
  const { tipoEvento, nomeItem, categoria, tipoPropriedade, unidadeCobranca, custoAluguerSugerido } = req.body;
  if (!nomeItem) return res.status(400).json({ error: "payload_invalido" });
  const cat = req.tenantData.catalogoPersonalizacao || (req.tenantData.catalogoPersonalizacao = {});
  if (!cat.itensTemplateCustom) cat.itensTemplateCustom = [];
  const item = {
    id: nextId(cat.itensTemplateCustom),
    tipoEvento: tipoEvento || null,
    nomeItem,
    categoria: categoria || "Geral",
    tipoPropriedade: tipoPropriedade || "ALUGADO",
    unidadeCobranca: unidadeCobranca || "UNIDADE",
    custoAluguerSugerido: custoAluguerSugerido || 0,
  };
  cat.itensTemplateCustom.push(item);
  res.status(201).json(item);
});

export default router;
