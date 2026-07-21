import { useEffect, useState } from "react";
import { LifeBuoy, Lightbulb, ThumbsUp, Send, Loader2, ChevronDown, ChevronUp } from "lucide-react";
import { Panel } from "../components/ui";
import { api } from "../lib/api";

const STATUS_CONFIG = {
  NOVO: { label: "Novo", cls: "bg-signal-blue/10 text-signal-blue border-signal-blue/30" },
  EM_ANALISE: { label: "Em análise", cls: "bg-signal-amber/10 text-signal-amber border-signal-amber/30" },
  RESPONDIDO: { label: "Respondido", cls: "bg-signal-green/10 text-signal-green border-signal-green/30" },
  RESOLVIDO: { label: "Resolvido", cls: "bg-ink-500/10 text-ink-300 border-base-700" },
};

function StatusBadge({ status }) {
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.NOVO;
  return <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${cfg.cls}`}>{cfg.label}</span>;
}

function capturarContextoTecnico() {
  return {
    browser: typeof navigator !== "undefined" ? navigator.userAgent : "desconhecido",
    ecra: typeof window !== "undefined" ? `${window.innerWidth}x${window.innerHeight}` : "desconhecido",
    url: typeof window !== "undefined" ? window.location.hash || "/" : "/",
  };
}

function FormularioSuporte({ onCriado }) {
  const [categoria, setCategoria] = useState("ERRO");
  const [urgencia, setUrgencia] = useState("BAIXA");
  const [assunto, setAssunto] = useState("");
  const [descricao, setDescricao] = useState("");
  const [aEnviar, setAEnviar] = useState(false);

  async function submeter(e) {
    e.preventDefault();
    setAEnviar(true);
    try {
      await api.criarChamadoSuporte({
        categoria,
        urgencia,
        assunto,
        descricao,
        contextoTecnico: capturarContextoTecnico(),
      });
      setAssunto("");
      setDescricao("");
      setUrgencia("BAIXA");
      onCriado?.();
    } catch {
      /* toast global já mostra o erro */
    } finally {
      setAEnviar(false);
    }
  }

  return (
    <Panel
      title="Preciso de ajuda técnica"
      subtitle="Reporta um erro, uma dúvida operacional ou uma questão financeira."
      className="border-t-2 border-t-signal-red/60"
    >
      <form onSubmit={submeter} className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-ink-500 mb-1.5">Categoria</label>
            <select value={categoria} onChange={(e) => setCategoria(e.target.value)} className="w-full rounded-lg bg-base-800 border border-base-700 px-3 py-2 text-sm text-ink-100">
              <option value="ERRO">Erro / Bug</option>
              <option value="DUVIDA">Dúvida</option>
              <option value="FINANCEIRO">Financeiro</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-500 mb-1.5">Urgência</label>
            <select value={urgencia} onChange={(e) => setUrgencia(e.target.value)} className="w-full rounded-lg bg-base-800 border border-base-700 px-3 py-2 text-sm text-ink-100">
              <option value="BAIXA">Baixa</option>
              <option value="MEDIA">Média</option>
              <option value="ALTA">Alta</option>
            </select>
          </div>
        </div>
        <div>
          <label className="block text-xs font-medium text-ink-500 mb-1.5">Assunto</label>
          <input
            required maxLength={150} value={assunto} onChange={(e) => setAssunto(e.target.value)}
            placeholder="Ex: Não consigo clonar um evento"
            className="w-full rounded-lg bg-base-800 border border-base-700 px-3 py-2 text-sm text-ink-100 placeholder:text-ink-600"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-ink-500 mb-1.5">Descreve o que aconteceu</label>
          <textarea
            required maxLength={4000} rows={4} value={descricao} onChange={(e) => setDescricao(e.target.value)}
            placeholder="Quanto mais detalhe, mais rápido conseguimos ajudar..."
            className="w-full rounded-lg bg-base-800 border border-base-700 px-3 py-2 text-sm text-ink-100 placeholder:text-ink-600 resize-none"
          />
        </div>
        {categoria === "ERRO" && urgencia === "ALTA" && (
          <p className="text-[11px] text-signal-red bg-signal-red/10 border border-signal-red/30 rounded-lg px-3 py-2">
            Marcado como urgente — a equipa é alertada imediatamente.
          </p>
        )}
        <button
          type="submit" disabled={aEnviar}
          className="w-full flex items-center justify-center gap-2 rounded-lg bg-signal-red/90 hover:bg-signal-red text-white font-semibold text-sm py-2.5 transition disabled:opacity-60"
        >
          {aEnviar ? <Loader2 size={16} className="animate-spin" /> : <Send size={15} />}
          Abrir chamado
        </button>
      </form>
    </Panel>
  );
}

function FormularioFeedback({ onCriado }) {
  const [moduloAfetado, setModuloAfetado] = useState("Eventos");
  const [assunto, setAssunto] = useState("");
  const [descricao, setDescricao] = useState("");
  const [publico, setPublico] = useState(true);
  const [aEnviar, setAEnviar] = useState(false);

  async function submeter(e) {
    e.preventDefault();
    setAEnviar(true);
    try {
      await api.criarFeedback({ moduloAfetado, categoria: publico ? "ROADMAP" : "SUGESTAO", assunto, descricao, publico });
      setAssunto("");
      setDescricao("");
      onCriado?.();
    } catch {
      /* toast global já mostra o erro */
    } finally {
      setAEnviar(false);
    }
  }

  return (
    <Panel
      title="Sugerir uma melhoria"
      subtitle="Ajuda-nos a decidir o que construir a seguir."
      className="border-t-2 border-t-signal-blue/60"
    >
      <form onSubmit={submeter} className="space-y-3">
        <div>
          <label className="block text-xs font-medium text-ink-500 mb-1.5">Módulo afetado</label>
          <select value={moduloAfetado} onChange={(e) => setModuloAfetado(e.target.value)} className="w-full rounded-lg bg-base-800 border border-base-700 px-3 py-2 text-sm text-ink-100">
            {["Eventos", "Artistas", "Comitivas", "Motoristas", "BI", "Alertas", "Configurações", "Outro"].map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-ink-500 mb-1.5">Título da ideia</label>
          <input
            required maxLength={150} value={assunto} onChange={(e) => setAssunto(e.target.value)}
            placeholder="Ex: Módulo de venda de bilhetes"
            className="w-full rounded-lg bg-base-800 border border-base-700 px-3 py-2 text-sm text-ink-100 placeholder:text-ink-600"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-ink-500 mb-1.5">Descreve a tua sugestão</label>
          <textarea
            required maxLength={4000} rows={4} value={descricao} onChange={(e) => setDescricao(e.target.value)}
            placeholder="Que problema é que isto resolveria para ti?"
            className="w-full rounded-lg bg-base-800 border border-base-700 px-3 py-2 text-sm text-ink-100 placeholder:text-ink-600 resize-none"
          />
        </div>
        <label className="flex items-center justify-between text-xs text-ink-300 bg-base-800/60 rounded-lg px-3 py-2.5">
          <span>Tornar pública no Roadmap (outros clientes podem ver e apoiar)</span>
          <input type="checkbox" checked={publico} onChange={(e) => setPublico(e.target.checked)} className="accent-signal-blue" />
        </label>
        <button
          type="submit" disabled={aEnviar}
          className="w-full flex items-center justify-center gap-2 rounded-lg bg-signal-blue/90 hover:bg-signal-blue text-white font-semibold text-sm py-2.5 transition disabled:opacity-60"
        >
          {aEnviar ? <Loader2 size={16} className="animate-spin" /> : <Lightbulb size={15} />}
          Enviar sugestão
        </button>
      </form>
    </Panel>
  );
}

function CartaoChamado({ ticket }) {
  const [aberto, setAberto] = useState(false);
  const [mensagens, setMensagens] = useState(ticket.mensagens || null);
  const [novaMensagem, setNovaMensagem] = useState("");
  const [aEnviar, setAEnviar] = useState(false);

  async function abrir() {
    setAberto((v) => !v);
    if (!mensagens) {
      try {
        const detalhe = await api.getChamado(ticket.id);
        setMensagens(detalhe.mensagens || []);
      } catch {
        setMensagens([]);
      }
    }
  }

  async function enviarResposta(e) {
    e.preventDefault();
    if (!novaMensagem.trim()) return;
    setAEnviar(true);
    try {
      const msg = await api.enviarMensagemChamado(ticket.id, novaMensagem.trim());
      setMensagens((prev) => [...(prev || []), msg]);
      setNovaMensagem("");
    } catch {
      /* toast global */
    } finally {
      setAEnviar(false);
    }
  }

  return (
    <div className="border border-base-700 rounded-xl overflow-hidden">
      <button onClick={abrir} className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-base-800/50 transition">
        <div className="min-w-0">
          <div className="flex items-center gap-2 mb-1">
            {ticket.tipoFluxo === "SUPORTE" ? <LifeBuoy size={13} className="text-signal-red shrink-0" /> : <Lightbulb size={13} className="text-signal-blue shrink-0" />}
            <p className="text-sm font-medium text-ink-100 truncate">{ticket.assunto}</p>
          </div>
          <p className="text-[11px] text-ink-500">{new Date(ticket.criadoEm).toLocaleString("pt-PT")}</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <StatusBadge status={ticket.status} />
          {aberto ? <ChevronUp size={16} className="text-ink-500" /> : <ChevronDown size={16} className="text-ink-500" />}
        </div>
      </button>
      {aberto && (
        <div className="border-t border-base-700 px-4 py-3 bg-base-900/40">
          <p className="text-xs text-ink-400 mb-3 whitespace-pre-wrap">{ticket.descricao}</p>
          {mensagens === null ? (
            <p className="text-xs text-ink-600">A carregar mensagens...</p>
          ) : (
            <div className="space-y-2 mb-3">
              {mensagens.map((m) => (
                <div key={m.id} className={`text-xs rounded-lg px-3 py-2 max-w-[85%] ${m.remetente === "FUNDADOR" ? "bg-signal-green/10 border border-signal-green/25 ml-auto text-right" : "bg-base-800 border border-base-700"}`}>
                  <p className="font-semibold text-[10px] text-ink-500 mb-1">{m.remetente === "FUNDADOR" ? "Equipa SGBILE" : "Tu"}</p>
                  <p className="text-ink-200">{m.mensagem}</p>
                </div>
              ))}
              {mensagens.length === 0 && <p className="text-xs text-ink-600">Ainda sem respostas — a equipa foi notificada.</p>}
            </div>
          )}
          <form onSubmit={enviarResposta} className="flex gap-2">
            <input
              value={novaMensagem} onChange={(e) => setNovaMensagem(e.target.value)} maxLength={4000}
              placeholder="Escreve uma mensagem..."
              className="flex-1 rounded-lg bg-base-800 border border-base-700 px-3 py-2 text-xs text-ink-100 placeholder:text-ink-600"
            />
            <button type="submit" disabled={aEnviar} className="rounded-lg bg-base-700 hover:bg-base-600 text-ink-100 px-3 py-2 disabled:opacity-60">
              <Send size={14} />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

function Roadmap() {
  const [ideias, setIdeias] = useState([]);
  const [aCarregar, setACarregar] = useState(true);
  const [votadas, setVotadas] = useState(new Set());

  async function carregar() {
    setACarregar(true);
    try {
      setIdeias(await api.getRoadmapPublico());
    } catch {
      setIdeias([]);
    } finally {
      setACarregar(false);
    }
  }

  useEffect(() => { carregar(); }, []);

  async function votar(id) {
    try {
      const atualizado = await api.votarIdeiaRoadmap(id);
      setIdeias((prev) => prev.map((i) => (i.id === id ? { ...i, votosComunidade: atualizado.votosComunidade } : i)));
      setVotadas((prev) => new Set(prev).add(id));
    } catch {
      /* toast global (ex: "já votou") */
    }
  }

  return (
    <Panel title="Roadmap da comunidade" subtitle="Ideias públicas de todos os clientes SGBILE, ordenadas por popularidade.">
      {aCarregar ? (
        <p className="text-xs text-ink-600">A carregar roadmap...</p>
      ) : ideias.length === 0 ? (
        <p className="text-xs text-ink-600">Ainda não há ideias públicas — sê o primeiro a sugerir uma acima.</p>
      ) : (
        <ul className="space-y-2">
          {ideias.map((ideia) => (
            <li key={ideia.id} className="flex items-center gap-3 border border-base-700 rounded-xl px-4 py-3">
              <button
                onClick={() => votar(ideia.id)}
                disabled={votadas.has(ideia.id)}
                className={`flex flex-col items-center justify-center w-12 h-12 rounded-lg border shrink-0 transition ${votadas.has(ideia.id) ? "bg-signal-green/10 border-signal-green/30 text-signal-green" : "border-base-700 text-ink-400 hover:border-signal-blue/50 hover:text-signal-blue"}`}
              >
                <ThumbsUp size={14} />
                <span className="text-[11px] font-semibold mt-0.5">{ideia.votosComunidade}</span>
              </button>
              <div className="min-w-0">
                <p className="text-sm font-medium text-ink-100 truncate">{ideia.assunto}</p>
                <p className="text-xs text-ink-500 truncate">{ideia.moduloAfetado} · {ideia.descricao}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export default function SuporteFeedback() {
  const [meusChamados, setMeusChamados] = useState([]);
  const [aCarregar, setACarregar] = useState(true);

  async function carregarChamados() {
    setACarregar(true);
    try {
      setMeusChamados(await api.getMeusChamados());
    } catch {
      setMeusChamados([]);
    } finally {
      setACarregar(false);
    }
  }

  useEffect(() => { carregarChamados(); }, []);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <FormularioSuporte onCriado={carregarChamados} />
        <FormularioFeedback onCriado={carregarChamados} />
      </div>

      <Panel title="Os teus chamados" subtitle="Histórico e estado de tudo o que já enviaste.">
        {aCarregar ? (
          <p className="text-xs text-ink-600">A carregar...</p>
        ) : meusChamados.length === 0 ? (
          <p className="text-xs text-ink-600">Ainda não abriste nenhum chamado.</p>
        ) : (
          <div className="space-y-2">
            {meusChamados.map((t) => <CartaoChamado key={t.id} ticket={t} />)}
          </div>
        )}
      </Panel>

      <Roadmap />
    </div>
  );
}
