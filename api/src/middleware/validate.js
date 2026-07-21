import { z } from "zod";

/**
 * Fábrica de middleware de validação. Uso:
 *
 *   router.post("/", validate(schemas.criarComitiva), (req, res) => { ... });
 *
 * Substitui os `if (!campo) return 400` espalhados pelas rotas por um
 * único ponto de verdade por recurso, com mensagens consistentes e
 * strip automático de campos não esperados (`req.body` passa a ser
 * exatamente o `parsed.data` — nunca o body cru do cliente).
 */
export function validate(schema, origem = "body") {
  return (req, res, next) => {
    const alvo = origem === "query" ? req.query : origem === "params" ? req.params : req.body;
    const resultado = schema.safeParse(alvo);
    if (!resultado.success) {
      return res.status(400).json({
        error: "payload_invalido",
        message: "Dados do pedido inválidos.",
        detalhes: resultado.error.issues.map((i) => ({ campo: i.path.join("."), problema: i.message })),
      });
    }
    if (origem === "query") req.query = resultado.data;
    else if (origem === "params") req.params = resultado.data;
    else req.body = resultado.data;
    next();
  };
}

// ---------- Schemas partilhados ----------
const idNumerico = z.coerce.number().int().positive();
const dataISO = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data deve estar no formato AAAA-MM-DD").optional().nullable();
const textoObrigatorio = (campo, max = 255) =>
  z.string().trim().min(1, `${campo} é obrigatório`).max(max, `${campo} excede ${max} caracteres`);

export const schemas = {
  criarEvento: z.object({
    nome: textoObrigatorio("nome", 200),
    tipoEvento: textoObrigatorio("tipoEvento", 60),
    local: z.string().trim().max(255).optional().default(""),
    dataInicio: dataISO,
    dataFim: dataISO,
    orcamentoTotal: z.coerce.number().nonnegative().optional().default(0),
    empresasParceiras: z.union([z.array(z.string()), z.string()]).optional(),
  }),

  editarEvento: z.object({
    nome: z.string().trim().min(1).max(200).optional(),
    local: z.string().trim().max(255).optional(),
    dataInicio: dataISO,
    dataFim: dataISO,
    orcamentoTotal: z.coerce.number().nonnegative().optional(),
    statusEvento: z.enum(["planeamento", "confirmado", "em_curso", "concluido", "cancelado"]).optional(),
  }).partial(),

  criarComitiva: z.object({
    nome: textoObrigatorio("nome", 200),
    tipo: textoObrigatorio("tipo", 60),
    origem: z.string().trim().max(200).optional(),
    origemViagem: z.string().trim().max(200).optional(),
    membros: z.coerce.number().int().positive().max(200).optional(),
    chegada: z.string().optional().nullable(),
    horaChegadaPrevista: z.string().optional().nullable(),
    eventoId: idNumerico.optional(),
    papeis: z.union([z.array(z.string()), z.string()]).optional(),
    stakeholders: z.union([z.array(z.string()), z.string()]).optional(),
    descricao: z.string().trim().max(2000).optional(),
  }),

  idParam: z.object({ id: idNumerico }),

  loginCredenciais: z.object({
    email: z.string().trim().email("Email inválido"),
    senha: z.string().min(8, "A palavra-passe deve ter pelo menos 8 caracteres"),
    tenantId: z.string().trim().min(1).optional(),
  }),

  // ---- Suporte & Feedback ----
  criarTicketSuporte: z.object({
    tipoFluxo: z.literal("SUPORTE"),
    categoria: z.enum(["ERRO", "DUVIDA", "FINANCEIRO"]),
    urgencia: z.enum(["BAIXA", "MEDIA", "ALTA"]).default("BAIXA"),
    assunto: textoObrigatorio("assunto", 150),
    descricao: textoObrigatorio("descricao", 4000),
    contextoTecnico: z.object({}).passthrough().optional(),
  }),

  criarTicketFeedback: z.object({
    tipoFluxo: z.literal("FEEDBACK"),
    categoria: z.enum(["SUGESTAO", "ROADMAP"]).default("SUGESTAO"),
    moduloAfetado: textoObrigatorio("moduloAfetado", 80),
    assunto: textoObrigatorio("assunto", 150),
    descricao: textoObrigatorio("descricao", 4000),
    publico: z.boolean().default(false),
  }),

  adicionarMensagemSuporte: z.object({
    mensagem: textoObrigatorio("mensagem", 4000),
  }),

  atualizarStatusTicket: z.object({
    status: z.enum(["NOVO", "EM_ANALISE", "RESPONDIDO", "RESOLVIDO"]),
  }),
};

// União discriminada pelo campo tipoFluxo — a mesma rota POST /suporte/tickets
// aceita ambos os formatos e o Zod escolhe o schema certo automaticamente.
schemas.criarTicket = z.discriminatedUnion("tipoFluxo", [schemas.criarTicketSuporte, schemas.criarTicketFeedback]);
