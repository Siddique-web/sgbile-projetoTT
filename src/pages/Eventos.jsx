import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus, Copy, X, Check, ChevronRight, Calendar, MapPin, Pencil,
  Mic2, Newspaper, GraduationCap, Trophy, Landmark, ChevronDown,
  Package, Settings2, CalendarClock, TrendingUp, Briefcase, Users2, Video, Users,
} from "lucide-react";
import { Panel, StatusPill } from "../components/ui";
import AcoesEventoModal from "../components/AcoesEventoModal";
import { api } from "../lib/api";
import { tryApi } from "../lib/apiHelper";
import { useAppData } from "../context/AppDataContext";
import {
  eventos as eventosMock,
  tiposEvento,
  comitivas as comitivasMock,
} from "../data/mockData";

const ICONE_TIPO = {
  SHOW: Mic2,
  CONFERENCIA_IMPRENSA: Newspaper,
  WORKSHOP_CORPORATIVO: GraduationCap,
  WORKSHOP_DESPORTIVO: Trophy,
  EVENTO_DESPORTIVO: Trophy,
  CULTURAL: Landmark,
  FEIRA_NEGOCIOS: Briefcase,
  PALESTRA: Users2,
  LIVE_STREAMING: Video,
  ENCONTRO_DIRIGENTES: Users2,
  GALA_CORPORATIVA: Briefcase,
  TEAM_BUILDING: Users2,
  LANCAMENTO_PRODUTO: Briefcase,
};

function formatarData(iso) {
  if (!iso) return "A definir";
  const d = new Date(iso + "T00:00:00");
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("pt-PT", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function tipoInfo(valor, tiposLista) {
  return tiposLista.find((t) => t.valor === valor);
}

export default function Eventos() {
  const { notifyDataChanged } = useAppData();
  const [eventos, setEventos] = useState(eventosMock);
  const [tiposLista, setTiposLista] = useState(tiposEvento);
  const [comitivasEvento, setComitivasEvento] = useState([]);
  const [selecionadoId, setSelecionadoId] = useState(eventosMock[0]?.id ?? null);
  const [mostrarFormNovo, setMostrarFormNovo] = useState(false);
  const [mostrarAcoes, setMostrarAcoes] = useState(false);
  const [mostrarEditar, setMostrarEditar] = useState(false);
  const [resumoFinanceiro, setResumoFinanceiro] = useState(null);
  const [usandoApi, setUsandoApi] = useState(false);

  const carregarEventos = useCallback(async () => {
    try {
      const data = await api.getEventos();
      setEventos(data);
      setUsandoApi(true);
    } catch {
      setEventos(eventosMock);
      setUsandoApi(false);
    }
  }, []);

  useEffect(() => {
    carregarEventos();
    tryApi(() => api.getTiposEvento(), () => tiposEvento).then(setTiposLista);
  }, [carregarEventos]);

  const carregarResumo = useCallback(async (eventoId) => {
    if (!eventoId) return;
    const res = await tryApi(
      () => api.getResumoFinanceiroEvento(eventoId),
      () => null
    );
    setResumoFinanceiro(res?.financeiro || null);
  }, []);

  const carregarComitivas = useCallback(async (eventoId) => {
    if (!eventoId) return;
    const data = await tryApi(
      () => api.getComitivasEvento(eventoId),
      () => comitivasMock.filter((c) => c.eventoId === eventoId || [1, 2].includes(c.id))
    );
    setComitivasEvento(data);
  }, []);

  useEffect(() => {
    if (selecionadoId) {
      carregarResumo(selecionadoId);
      carregarComitivas(selecionadoId);
    }
  }, [selecionadoId, carregarResumo, carregarComitivas, mostrarAcoes]);

  const selecionado = eventos.find((e) => e.id === selecionadoId) || null;
  const infoSelecionado = selecionado ? tipoInfo(selecionado.tipoEvento, tiposLista) : null;
  const podeEditarClone = !selecionado?.clonadoDe || (selecionado?.edicoesRestantes ?? 1) > 0;

  async function handleCriarEvento(dados) {
    try {
      const novo = await tryApi(
        () => api.criarEvento({ ...dados, orcamentoTotal: Number(dados.orcamentoTotal) || 0 }),
        () => {
          const novoId = Math.max(0, ...eventos.map((e) => e.id)) + 1;
          return {
            id: novoId,
            ...dados,
            custoRealTotal: 0,
            statusEvento: "planeamento",
          };
        }
      );
      setEventos((prev) => [...prev, novo]);
      if (!usandoApi) {
        // mock offline
      } else {
        await carregarEventos();
      }
      setSelecionadoId(novo.id);
      setMostrarFormNovo(false);
      notifyDataChanged();
    } catch (err) {
      alert(err.message);
    }
  }

  async function handleClonar(evento) {
    try {
      const clone = await tryApi(
        () => api.clonarEvento(evento.id),
        () => {
          const novoId = Math.max(0, ...eventos.map((e) => e.id)) + 1;
          return {
            ...evento,
            id: novoId,
            dataInicio: null,
            dataFim: null,
            custoRealTotal: 0,
            statusEvento: "planeamento",
            clonadoDe: evento.id,
          };
        }
      );
      if (!usandoApi) {
        setEventos((prev) => [...prev, { ...clone, edicoesRestantes: 1 }]);
      } else {
        await carregarEventos();
      }
      setSelecionadoId(clone.id);
      notifyDataChanged();
    } catch (err) {
      alert(err.message);
    }
  }

  async function handleAtualizarEvento(dados) {
    if (!selecionado) return;
    try {
      const atualizado = await tryApi(
        () => api.atualizarEvento(selecionado.id, dados),
        () => ({ ...selecionado, ...dados, edicoesRestantes: selecionado.clonadoDe ? Math.max(0, (selecionado.edicoesRestantes ?? 1) - 1) : undefined })
      );
      setEventos((prev) => prev.map((e) => (e.id === selecionado.id ? { ...e, ...atualizado } : e)));
      setMostrarEditar(false);
      notifyDataChanged();
      if (selecionado.clonadoDe && (selecionado.edicoesRestantes ?? 1) <= 1) {
        alert("Aviso: este evento duplicado já foi editado uma vez. Não será possível editar novamente.");
      }
    } catch (err) {
      alert(err.message);
    }
  }

  return (
    <div className="grid lg:grid-cols-[340px_1fr] gap-5">
      {/* Coluna esquerda: lista de eventos */}
      <div className="space-y-4">
        <button
          onClick={() => setMostrarFormNovo(true)}
          className="w-full flex items-center justify-center gap-1.5 bg-gold-500 hover:bg-gold-400 text-base-950 text-sm font-medium px-3.5 py-2.5 rounded-lg transition-colors"
        >
          <Plus size={15} /> Novo Evento
        </button>

        <button
          disabled={!selecionadoId}
          onClick={() => setMostrarAcoes(true)}
          className="w-full flex items-center justify-center gap-1.5 bg-base-800 hover:bg-base-700 disabled:opacity-40 disabled:cursor-not-allowed text-ink-100 text-sm font-medium px-3.5 py-2.5 rounded-lg border border-base-600 transition-colors"
        >
          <Settings2 size={15} /> Gerir Recursos, Integrantes & Motoristas
        </button>

        {!selecionadoId && (
          <p className="text-[11px] text-ink-500 px-1">Seleciona um evento para alocar materiais, integrantes e motoristas.</p>
        )}

        <div className="space-y-1.5">
          {eventos.map((e) => {
            const info = tipoInfo(e.tipoEvento, tiposLista);
            const Icone = ICONE_TIPO[e.tipoEvento] || Calendar;
            return (
              <button
                key={e.id}
                onClick={() => setSelecionadoId(e.id)}
                className={`w-full text-left flex items-start gap-3 px-3.5 py-3 rounded-lg border transition-colors ${
                  selecionadoId === e.id ? "bg-base-800 border-base-600" : "bg-base-850 border-base-700 hover:border-base-600"
                }`}
              >
                <div className="w-8 h-8 rounded-lg bg-base-700 flex items-center justify-center shrink-0 mt-0.5">
                  <Icone size={14} className="text-gold-400" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-ink-100 truncate">{e.nome}</p>
                  <p className="text-[11px] text-ink-500 mt-0.5">{info?.label}</p>
                  <div className="mt-1.5">
                    <StatusPill estado={e.statusEvento} />
                  </div>
                </div>
                <ChevronRight size={14} className="text-ink-500 shrink-0 mt-1" />
              </button>
            );
          })}
        </div>
      </div>

      {/* Coluna direita: ficha do evento selecionado */}
      <div className="space-y-5">
        {!selecionado && (
          <Panel>
            <div className="text-center py-10">
              <Calendar size={28} className="text-ink-500 mx-auto mb-2" />
              <p className="text-sm text-ink-500">Seleciona um evento na lista para ver os detalhes e o checklist.</p>
            </div>
          </Panel>
        )}

        {selecionado && (
          <>
            <Panel
              title={selecionado.nome}
              subtitle={`${infoSelecionado?.label} · ${infoSelecionado?.focoLogistico}`}
              action={
                <div className="flex gap-2">
                  {podeEditarClone && (
                    <button
                      onClick={() => setMostrarEditar(true)}
                      className="flex items-center gap-1.5 text-xs text-ink-300 hover:text-ink-100 bg-base-700 hover:bg-base-600 px-2.5 py-1.5 rounded-md transition-colors"
                    >
                      <Pencil size={12} /> Editar
                    </button>
                  )}
                  <button
                    onClick={() => handleClonar(selecionado)}
                    className="flex items-center gap-1.5 text-xs text-ink-300 hover:text-ink-100 bg-base-700 hover:bg-base-600 px-2.5 py-1.5 rounded-md transition-colors"
                    title="Duplicar evento — permite editar uma vez após duplicar"
                  >
                    <Copy size={12} /> Duplicar Evento
                  </button>
                </div>
              }
            >
              {selecionado.clonadoDe && (
                <div className={`mb-4 rounded-lg p-3 text-xs border ${podeEditarClone ? "bg-signal-amber/10 border-signal-amber/30 text-signal-amber" : "bg-signal-red/10 border-signal-red/30 text-signal-red"}`}>
                  {podeEditarClone
                    ? "Evento duplicado — pode editar uma única vez antes do bloqueio."
                    : "Segunda edição bloqueada — este evento clonado já foi editado."}
                </div>
              )}

              {(selecionado.empresasParceiras || []).length > 0 && (
                <div className="mb-4 text-xs text-signal-blue bg-signal-blue/10 border border-signal-blue/20 rounded-lg px-3 py-2">
                  Empresas parceiras: {selecionado.empresasParceiras.join(", ")}
                </div>
              )}
              <div className="grid sm:grid-cols-2 gap-4 text-sm mb-4">
                <div className="flex items-center gap-2 text-ink-300">
                  <MapPin size={13} className="text-ink-500" /> {selecionado.local || "Local a definir"}
                </div>
                <div className="flex items-center gap-2 text-ink-300">
                  <Calendar size={13} className="text-ink-500" />
                  {formatarData(selecionado.dataInicio)} → {formatarData(selecionado.dataFim)}
                </div>
                <div>
                  <p className="text-xs text-ink-500 mb-1">Orçamento Total</p>
                  <p className="text-ink-100 tabular">{(selecionado.orcamentoTotal || 0).toLocaleString()} MZN</p>
                </div>
                <div>
                  <p className="text-xs text-ink-500 mb-1">Custo Real</p>
                  <p className="text-ink-100 tabular">
                    {(resumoFinanceiro?.custoRealCalculado ?? selecionado.custoRealTotal ?? 0).toLocaleString()} MZN
                  </p>
                </div>
              </div>

              {resumoFinanceiro && (
                <div className="grid sm:grid-cols-3 gap-3 mb-4">
                  <div className="bg-base-800 rounded-lg p-3 border border-base-700">
                    <p className="text-[10px] text-ink-500 flex items-center gap-1"><Package size={11} /> Alugueres</p>
                    <p className="text-sm font-semibold text-signal-amber tabular mt-1">{resumoFinanceiro.custoAlugueres.toLocaleString()} MZN</p>
                  </div>
                  <div className="bg-base-800 rounded-lg p-3 border border-base-700">
                    <p className="text-[10px] text-ink-500 flex items-center gap-1"><TrendingUp size={11} /> Integrantes</p>
                    <p className="text-sm font-semibold text-signal-blue tabular mt-1">{resumoFinanceiro.custoIntegrantes.toLocaleString()} MZN</p>
                  </div>
                  <div className="bg-base-800 rounded-lg p-3 border border-base-700">
                    <p className="text-[10px] text-ink-500">Lucro / Prejuízo</p>
                    <p className={`text-sm font-semibold tabular mt-1 ${resumoFinanceiro.lucroPrejuizo >= 0 ? "text-signal-green" : "text-signal-red"}`}>
                      {resumoFinanceiro.lucroPrejuizo.toLocaleString()} MZN
                    </p>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => setMostrarAcoes(true)}
                className="mb-4 flex items-center gap-1.5 text-xs text-gold-400 hover:text-gold-300 font-medium"
              >
                <CalendarClock size={13} /> Abrir gestão completa e gerar cronograma
              </button>

              <div
                className={`rounded-lg p-3 text-xs flex items-center gap-2 ${
                  infoSelecionado?.ativaLogisticaArtistica
                    ? "bg-gold-500/10 text-gold-400 border border-gold-500/30"
                    : "bg-base-800 text-ink-400 border border-base-700"
                }`}
              >
                {infoSelecionado?.ativaLogisticaArtistica ? (
                  <>
                    <Mic2 size={13} />
                    Logística artística ativa — este evento usa os módulos de Artistas, Vindas, Alertas (vistos/voos) e Motoristas.
                  </>
                ) : (
                  <>
                    <X size={13} />
                    Logística artística não aplicável a este tipo de evento — a gestão é feita apenas pelo checklist de recursos abaixo.
                  </>
                )}
              </div>
            </Panel>

            {/* Comitivas vinculadas ao evento */}
            <Panel
              title="Comitivas do Evento"
              subtitle="Participantes registados — alinhado com o módulo Comitivas"
            >
              <div className="space-y-2.5">
                {comitivasEvento.map((c) => (
                  <div key={c.id} className="flex items-start justify-between gap-3 bg-base-800 border border-base-700 rounded-lg px-3.5 py-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-ink-100 flex items-center gap-2">
                        <Users size={14} className="text-gold-400 shrink-0" />
                        {c.nome}
                      </p>
                      <p className="text-[11px] text-ink-500 mt-0.5">
                        {c.tipo} · {c.membros} pessoa(s) · {c.origem}
                      </p>
                      {(c.papeis || []).length > 0 && (
                        <p className="text-[11px] text-ink-400 mt-1">Papéis: {c.papeis.join(", ")}</p>
                      )}
                      {(c.stakeholders || []).length > 0 && (
                        <p className="text-[11px] text-ink-400">Stakeholders: {c.stakeholders.join(", ")}</p>
                      )}
                      {c.horaChegadaPrevista && (
                        <p className="text-[11px] text-ink-500 mt-1">Chegada prevista: {formatarData(String(c.horaChegadaPrevista).slice(0, 10))}</p>
                      )}
                    </div>
                    <StatusPill estado={c.confirmada ? "verde" : c.estado === "critico" ? "vermelho" : c.estado === "atencao" ? "amarelo" : "ok"} />
                  </div>
                ))}
                {comitivasEvento.length === 0 && (
                  <p className="text-sm text-ink-500 text-center py-6">Nenhuma comitiva vinculada — crie no módulo Comitivas ou associe integrantes com comitiva.</p>
                )}
              </div>
            </Panel>
          </>
        )}
      </div>

      {mostrarFormNovo && (
        <FormNovoEvento tiposLista={tiposLista} onClose={() => setMostrarFormNovo(false)} onSubmit={handleCriarEvento} />
      )}

      {mostrarEditar && selecionado && (
        <FormEditarEvento
          evento={selecionado}
          onClose={() => setMostrarEditar(false)}
          onSubmit={handleAtualizarEvento}
        />
      )}

      {mostrarAcoes && selecionado && (
        <AcoesEventoModal
          evento={selecionado}
          onClose={() => setMostrarAcoes(false)}
          onRefresh={() => {
            carregarResumo(selecionado.id);
            carregarComitivas(selecionado.id);
            notifyDataChanged();
          }}
        />
      )}
    </div>
  );
}

function FormEditarEvento({ evento, onClose, onSubmit }) {
  const [form, setForm] = useState({
    nome: evento.nome || "",
    local: evento.local || "",
    dataInicio: evento.dataInicio || "",
    dataFim: evento.dataFim || "",
    orcamentoTotal: evento.orcamentoTotal || "",
    empresasParceiras: (evento.empresasParceiras || []).join(", "),
  });

  function handleSubmit(e) {
    e.preventDefault();
    onSubmit({
      ...form,
      orcamentoTotal: Number(form.orcamentoTotal) || 0,
      empresasParceiras: form.empresasParceiras.split(",").map((s) => s.trim()).filter(Boolean),
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <form onSubmit={handleSubmit} onClick={(e) => e.stopPropagation()} className="bg-base-850 border border-base-700 rounded-xl max-w-lg w-full rise-in">
        <div className="flex items-center justify-between px-5 py-4 border-b border-base-700">
          <h3 className="font-display text-sm font-semibold text-ink-100">Editar Evento</h3>
          <button type="button" onClick={onClose} className="text-ink-500 hover:text-ink-100"><X size={18} /></button>
        </div>
        <div className="p-5 space-y-3">
          <input required value={form.nome} onChange={(e) => setForm((f) => ({ ...f, nome: e.target.value }))} placeholder="Nome" className="w-full bg-base-800 border border-base-700 rounded-lg px-3 py-2 text-sm text-ink-100 outline-none focus:border-gold-500" />
          <input value={form.local} onChange={(e) => setForm((f) => ({ ...f, local: e.target.value }))} placeholder="Local" className="w-full bg-base-800 border border-base-700 rounded-lg px-3 py-2 text-sm text-ink-100 outline-none focus:border-gold-500" />
          <div className="grid grid-cols-2 gap-3">
            <input type="date" value={form.dataInicio} onChange={(e) => setForm((f) => ({ ...f, dataInicio: e.target.value }))} className="bg-base-800 border border-base-700 rounded-lg px-3 py-2 text-sm text-ink-100 outline-none focus:border-gold-500" />
            <input type="date" value={form.dataFim} onChange={(e) => setForm((f) => ({ ...f, dataFim: e.target.value }))} className="bg-base-800 border border-base-700 rounded-lg px-3 py-2 text-sm text-ink-100 outline-none focus:border-gold-500" />
          </div>
          <input type="number" value={form.orcamentoTotal} onChange={(e) => setForm((f) => ({ ...f, orcamentoTotal: e.target.value }))} placeholder="Orçamento MZN" className="w-full bg-base-800 border border-base-700 rounded-lg px-3 py-2 text-sm text-ink-100 outline-none focus:border-gold-500" />
          <input value={form.empresasParceiras} onChange={(e) => setForm((f) => ({ ...f, empresasParceiras: e.target.value }))} placeholder="Empresas parceiras (separadas por vírgula)" className="w-full bg-base-800 border border-base-700 rounded-lg px-3 py-2 text-sm text-ink-100 outline-none focus:border-gold-500" />
        </div>
        <div className="flex justify-end gap-3 px-5 py-4 border-t border-base-700">
          <button type="button" onClick={onClose} className="text-sm text-ink-500 px-3 py-2">Cancelar</button>
          <button type="submit" className="bg-gold-500 hover:bg-gold-400 text-base-950 text-sm font-medium px-4 py-2 rounded-lg">Guardar</button>
        </div>
      </form>
    </div>
  );
}

function FormNovoEvento({ tiposLista, onClose, onSubmit }) {
  const [form, setForm] = useState({
    nome: "", tipoEvento: "", local: "", dataInicio: "", dataFim: "", orcamentoTotal: "", empresasParceiras: "",
  });
  const [mostrarDetalhesTipo, setMostrarDetalhesTipo] = useState(false);

  const info = tipoInfo(form.tipoEvento, tiposLista);

  function handleChange(campo, valor) {
    setForm((prev) => ({ ...prev, [campo]: valor }));
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!form.nome.trim() || !form.tipoEvento) return;
    onSubmit({ ...form, orcamentoTotal: Number(form.orcamentoTotal) || 0, empresasParceiras: form.empresasParceiras.split(",").map((s) => s.trim()).filter(Boolean) });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="bg-base-850 border border-base-700 rounded-xl max-w-lg w-full max-h-[88vh] overflow-y-auto rise-in"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-base-700">
          <h3 className="font-display text-sm font-semibold text-ink-100">Novo Evento — Motor de Modelos</h3>
          <button type="button" onClick={onClose} className="text-ink-500 hover:text-ink-100">
            <X size={18} />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div>
            <label className="block text-xs text-ink-500 mb-1.5">Tipo de Evento *</label>
            <div className="grid grid-cols-1 gap-2">
              {tiposLista.map((t) => {
                const Icone = ICONE_TIPO[t.valor] || Calendar;
                const ativo = form.tipoEvento === t.valor;
                return (
                  <button
                    key={t.valor}
                    type="button"
                    onClick={() => handleChange("tipoEvento", t.valor)}
                    className={`flex items-start gap-3 text-left px-3.5 py-2.5 rounded-lg border transition-colors ${
                      ativo ? "bg-gold-500/10 border-gold-500" : "bg-base-800 border-base-700 hover:border-base-600"
                    }`}
                  >
                    <Icone size={15} className={ativo ? "text-gold-400 mt-0.5" : "text-ink-500 mt-0.5"} />
                    <div className="min-w-0">
                      <p className={`text-sm font-medium ${ativo ? "text-gold-400" : "text-ink-100"}`}>{t.label}</p>
                      <p className="text-[11px] text-ink-500">{t.focoLogistico}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {info && (
            <div className="bg-base-800 border border-base-700 rounded-lg p-3.5">
              <button
                type="button"
                onClick={() => setMostrarDetalhesTipo((v) => !v)}
                className="flex items-center justify-between w-full text-xs text-ink-300"
              >
                <span>Checklist sugerido para {info.label}</span>
                <ChevronDown size={14} className={`transition-transform ${mostrarDetalhesTipo ? "rotate-180" : ""}`} />
              </button>
              {mostrarDetalhesTipo && (
                <div className="flex flex-wrap gap-1.5 mt-2.5">
                  {info.categoriasRecursosSugeridas.map((c) => (
                    <span key={c} className="text-[11px] bg-base-700 text-ink-300 px-2 py-1 rounded-md">{c}</span>
                  ))}
                </div>
              )}
            </div>
          )}

          <div>
            <label className="block text-xs text-ink-500 mb-1.5">Nome do Evento *</label>
            <input
              required
              value={form.nome}
              onChange={(e) => handleChange("nome", e.target.value)}
              className="w-full bg-base-800 border border-base-700 rounded-lg px-3 py-2 text-sm text-ink-100 focus:border-gold-500 outline-none"
              placeholder="Ex: Corrida da Beira 2026"
            />
          </div>

          <div>
            <label className="block text-xs text-ink-500 mb-1.5">Local</label>
            <input
              value={form.local}
              onChange={(e) => handleChange("local", e.target.value)}
              className="w-full bg-base-800 border border-base-700 rounded-lg px-3 py-2 text-sm text-ink-100 focus:border-gold-500 outline-none"
              placeholder="Ex: Marginal da Beira"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-ink-500 mb-1.5">Data de Início</label>
              <input
                type="date"
                value={form.dataInicio}
                onChange={(e) => handleChange("dataInicio", e.target.value)}
                className="w-full bg-base-800 border border-base-700 rounded-lg px-3 py-2 text-sm text-ink-100 focus:border-gold-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-ink-500 mb-1.5">Data de Fim</label>
              <input
                type="date"
                value={form.dataFim}
                onChange={(e) => handleChange("dataFim", e.target.value)}
                className="w-full bg-base-800 border border-base-700 rounded-lg px-3 py-2 text-sm text-ink-100 focus:border-gold-500 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-ink-500 mb-1.5">Orçamento Total (MZN)</label>
            <input
              type="number"
              min={0}
              value={form.orcamentoTotal}
              onChange={(e) => handleChange("orcamentoTotal", e.target.value)}
              className="w-full bg-base-800 border border-base-700 rounded-lg px-3 py-2 text-sm text-ink-100 focus:border-gold-500 outline-none"
              placeholder="0"
            />
          </div>

          <div>
            <label className="block text-xs text-ink-500 mb-1.5">Empresas Parceiras (opcional)</label>
            <input
              value={form.empresasParceiras}
              onChange={(e) => handleChange("empresasParceiras", e.target.value)}
              className="w-full bg-base-800 border border-base-700 rounded-lg px-3 py-2 text-sm text-ink-100 focus:border-gold-500 outline-none"
              placeholder="Ex: ProSound Beira, Transfers Maputo"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 px-5 py-4 border-t border-base-700">
          <button type="button" onClick={onClose} className="text-sm text-ink-500 hover:text-ink-300 px-3 py-2">
            Cancelar
          </button>
          <button
            type="submit"
            disabled={!form.nome.trim() || !form.tipoEvento}
            className="flex items-center gap-1.5 bg-gold-500 hover:bg-gold-400 disabled:opacity-40 disabled:cursor-not-allowed text-base-950 text-sm font-medium px-4 py-2 rounded-lg transition-colors"
          >
            <Check size={15} /> Criar Evento
          </button>
        </div>
      </form>
    </div>
  );
}
