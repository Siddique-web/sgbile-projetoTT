import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Search, Plus, Copy, FileText, Calendar, Plane, Hotel, X, Check,
  ChevronRight, UserRound, Loader2, Clock, CheckCircle2, Pencil, Save, AlertCircle,
} from "lucide-react";
import { Panel, StatusPill } from "../components/ui";
import BriefingModal from "../components/BriefingModal";
import { api } from "../lib/api";
import { tryApi } from "../lib/apiHelper";
import { artistas as artistasMock, vindas as vindasMock } from "../data/mockData";
import { useAppData } from "../context/AppDataContext";

function formatarData(iso) {
  if (!iso) return "A confirmar";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("pt-PT", { day: "2-digit", month: "2-digit", year: "numeric" });
}

export default function Artistas() {
  const { notifyDataChanged } = useAppData();
  const [artistas, setArtistas] = useState([]);
  const [vindas, setVindas] = useState([]);
  const [paises, setPaises] = useState([]);
  const [hoteis, setHoteis] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busca, setBusca] = useState("");
  const [selecionadoId, setSelecionadoId] = useState(null);
  const [mostrarFormNovo, setMostrarFormNovo] = useState(false);
  const [vindaParaBriefing, setVindaParaBriefing] = useState(null);
  const [vindaCronograma, setVindaCronograma] = useState(null);
  const [periodo, setPeriodo] = useState({ inicio: "", fim: "" });
  const [editandoPerfil, setEditandoPerfil] = useState(false);
  const [formPerfil, setFormPerfil] = useState(null);
  const [salvandoPerfil, setSalvandoPerfil] = useState(false);
  const [vindaEditandoVisto, setVindaEditandoVisto] = useState(null);

  const carregar = useCallback(async () => {
    setLoading(true);
    try {
      const [arts, vnds, pais, htl] = await Promise.all([
        tryApi(() => api.getArtistas(), () => artistasMock),
        tryApi(() => api.getVindas(), () => vindasMock),
        tryApi(() => api.getPaisesArtista(), () => []),
        tryApi(() => api.getHoteis(), () => []),
      ]);
      setArtistas(arts);
      setVindas(vnds);
      setPaises(pais.length ? pais : ["Moçambique", "Angola", "Portugal", "África do Sul"]);
      setHoteis(htl);
      setSelecionadoId((prev) => prev ?? arts[0]?.id ?? null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const listaFiltrada = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return artistas
      .map((a) => {
        const vindasArt = vindas.filter((v) => v.artistaId === a.id);
        const pendenteChegada = vindasArt.some((v) => v.statusOperacao !== "concluido" && !v.artistaConfirmadoChegada);
        return {
          ...a,
          totalVindas: vindasArt.length,
          pendenteChegada,
        };
      })
      .filter((a) => !termo || a.nome.toLowerCase().includes(termo));
  }, [artistas, vindas, busca]);

  const selecionado = artistas.find((a) => a.id === selecionadoId) || null;

  const statsArtista = useMemo(() => {
    if (!selecionado) return null;
    const lista = vindas.filter((v) => v.artistaId === selecionado.id);
    const eventosIds = new Set(lista.filter((v) => v.eventoId).map((v) => v.eventoId));
    return {
      totalVindas: lista.length,
      eventosAssociados: eventosIds.size,
      chegadasConfirmadas: lista.filter((v) => v.artistaConfirmadoChegada).length,
      chegadasPendentes: lista.filter((v) => !v.artistaConfirmadoChegada && v.statusOperacao !== "concluido").length,
      custoTotal: lista.reduce((s, v) => s + (v.custoReal || 0), 0),
      orcamentoTotal: lista.reduce((s, v) => s + (v.orcamentoAlocado || 0), 0),
    };
  }, [selecionado, vindas]);

  function iniciarEdicaoPerfil() {
    if (!selecionado) return;
    setFormPerfil({
      contactoManager: selecionado.contactoManager || "",
      genero: selecionado.genero || "",
      restricoesAlimentares: selecionado.restricoesAlimentares || "",
      dadosMedicosRestricoes: selecionado.dadosMedicosRestricoes || "",
      passaporteNumero: selecionado.passaporteNumero || "",
      vistoNumero: selecionado.vistoNumero || "",
      vistoTipo: selecionado.vistoTipo || "",
      vistoEmissao: selecionado.vistoEmissao || "",
      vistoValidade: selecionado.vistoValidade || "",
      diasEstadia: selecionado.diasEstadia ?? "",
      materiaisTrazidos: selecionado.materiaisTrazidos || "",
    });
    setEditandoPerfil(true);
  }

  async function guardarPerfil() {
    if (!selecionado || !formPerfil) return;
    setSalvandoPerfil(true);
    try {
      const atualizado = await api.atualizarArtista(selecionado.id, formPerfil);
      setArtistas((prev) => prev.map((a) => (a.id === selecionado.id ? { ...a, ...atualizado } : a)));
      setEditandoPerfil(false);
      notifyDataChanged();
    } catch (err) {
      alert(err.message);
    } finally {
      setSalvandoPerfil(false);
    }
  }

  async function guardarVistoVinda(vindaId, dados) {
    try {
      const atualizada = await api.atualizarVinda(vindaId, dados);
      setVindas((prev) => prev.map((v) => (v.id === vindaId ? { ...v, ...atualizada } : v)));
      setVindaEditandoVisto(null);
      notifyDataChanged();
    } catch (err) {
      alert(err.message);
    }
  }

  const vindasDoArtista = useMemo(() => {
    if (!selecionado) return [];
    let lista = vindas.filter((v) => v.artistaId === selecionado.id);
    if (periodo.inicio) lista = lista.filter((v) => v.dataShow && v.dataShow >= periodo.inicio);
    if (periodo.fim) lista = lista.filter((v) => v.dataShow && v.dataShow <= periodo.fim);
    return lista.sort((a, b) => new Date(b.dataShow || 0) - new Date(a.dataShow || 0));
  }, [vindas, selecionado, periodo]);

  async function handleDuplicar(vindaOriginal) {
    try {
      const clone = await tryApi(
        () => api.duplicarVinda(vindaOriginal.id),
        () => {
          const novoId = Math.max(0, ...vindas.map((v) => v.id)) + 1;
          return { ...vindaOriginal, id: novoId, clonadoDe: vindaOriginal.id, statusOperacao: "planeamento" };
        }
      );
      setVindas((prev) => [clone, ...prev]);
      notifyDataChanged();
    } catch (err) {
      alert(err.message);
    }
  }

  async function handleCriarArtista(dados) {
    try {
      const novo = await tryApi(() => api.criarArtista(dados), () => {
        const novoId = Math.max(0, ...artistas.map((a) => a.id)) + 1;
        return { id: novoId, ...dados, exterior: dados.nacionalidade !== "Moçambique" };
      });
      setArtistas((prev) => [...prev, novo]);
      setSelecionadoId(novo.id);
      setMostrarFormNovo(false);
      notifyDataChanged();
    } catch (err) {
      alert(err.message);
    }
  }

  async function handleConfirmarChegada(vinda) {
    try {
      await api.confirmarChegadaArtista(selecionado.id, vinda.id, true);
      setVindas((prev) => prev.map((v) => (
        v.id === vinda.id ? { ...v, artistaConfirmadoChegada: true, statusOperacao: "em_curso" } : v
      )));
      notifyDataChanged();
    } catch (err) {
      alert(err.message);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-ink-500 gap-2">
        <Loader2 size={20} className="animate-spin" /> A carregar artistas...
      </div>
    );
  }

  return (
    <div className="grid lg:grid-cols-[320px_1fr] gap-5">
      <div className="space-y-4">
        <div className="relative">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-500" />
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar artista cadastrado..."
            className="w-full bg-base-850 border border-base-700 rounded-lg pl-9 pr-3 py-2.5 text-sm text-ink-100 placeholder:text-ink-500 focus:border-gold-500 outline-none"
          />
        </div>

        <button
          type="button"
          onClick={() => setMostrarFormNovo(true)}
          className="w-full flex items-center justify-center gap-1.5 bg-gold-500 hover:bg-gold-400 text-base-950 text-sm font-medium px-3.5 py-2.5 rounded-lg transition-colors"
        >
          <Plus size={15} /> Novo Artista
        </button>

        <div className="space-y-1.5 max-h-[560px] overflow-y-auto pr-1">
          {listaFiltrada.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => setSelecionadoId(a.id)}
              className={`w-full text-left flex items-center justify-between gap-2 px-3.5 py-3 rounded-lg border transition-colors ${
                selecionadoId === a.id ? "bg-base-800 border-base-600" : "bg-base-850 border-base-700 hover:border-base-600"
              }`}
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-ink-100 truncate">{a.nome}</p>
                <p className="text-[11px] text-ink-500">
                  {a.nacionalidade} · {a.totalVindas} vinda{a.totalVindas !== 1 ? "s" : ""}
                  {a.exterior ? " · Exterior" : ""}
                </p>
                {a.pendenteChegada && (
                  <span className="inline-flex items-center gap-0.5 mt-1 text-[10px] font-medium text-signal-red bg-signal-red/10 border border-signal-red/30 px-1.5 py-0.5 rounded">
                    <AlertCircle size={10} /> Não chegou
                  </span>
                )}
              </div>
              <ChevronRight size={14} className="text-ink-500 shrink-0" />
            </button>
          ))}
          {listaFiltrada.length === 0 && (
            <p className="text-xs text-ink-500 text-center py-6">Nenhum artista encontrado.</p>
          )}
        </div>
      </div>

      <div className="space-y-5">
        {!selecionado && (
          <Panel>
            <div className="text-center py-10">
              <UserRound size={28} className="text-ink-500 mx-auto mb-2" />
              <p className="text-sm text-ink-500">Seleciona um artista na lista.</p>
            </div>
          </Panel>
        )}

        {selecionado && (
          <>
            {statsArtista && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <StatCard label="Vindas" valor={statsArtista.totalVindas} />
                <StatCard label="Eventos" valor={statsArtista.eventosAssociados} />
                <StatCard label="Chegadas confirmadas" valor={statsArtista.chegadasConfirmadas} verde />
                <StatCard label="Chegadas pendentes" valor={statsArtista.chegadasPendentes} alerta={statsArtista.chegadasPendentes > 0} />
              </div>
            )}

            <Panel
              title={selecionado.nome}
              subtitle={`${selecionado.tipoParticipante} · ${selecionado.nacionalidade} · Cadastro Permanente`}
              action={
                !editandoPerfil ? (
                  <button type="button" onClick={iniciarEdicaoPerfil} className="flex items-center gap-1 text-xs text-gold-400 hover:text-gold-300">
                    <Pencil size={13} /> Editar
                  </button>
                ) : (
                  <div className="flex gap-2">
                    <button type="button" onClick={() => setEditandoPerfil(false)} className="text-xs text-ink-500 px-2 py-1">Cancelar</button>
                    <button type="button" disabled={salvandoPerfil} onClick={guardarPerfil} className="flex items-center gap-1 text-xs bg-gold-500 text-base-950 px-2.5 py-1 rounded-md disabled:opacity-50">
                      <Save size={12} /> {salvandoPerfil ? "A guardar..." : "Guardar"}
                    </button>
                  </div>
                )
              }
            >
              {!editandoPerfil ? (
                <div className="grid sm:grid-cols-2 gap-4 text-sm">
                  <CampoLeitura label="Contacto do Manager" valor={selecionado.contactoManager} />
                  <CampoLeitura label="Género / Tipo" valor={selecionado.genero} />
                  <CampoLeitura label="Restrições Alimentares" valor={selecionado.restricoesAlimentares} />
                  <CampoLeitura label="Dados Médicos" valor={selecionado.dadosMedicosRestricoes} />
                  {(selecionado.exterior || selecionado.nacionalidade !== "Moçambique") && (
                    <>
                      <CampoLeitura label="Passaporte" valor={selecionado.passaporteNumero} />
                      <CampoLeitura label="Nº Visto" valor={selecionado.vistoNumero} />
                      <CampoLeitura label="Tipo de Visto" valor={selecionado.vistoTipo} />
                      <CampoLeitura label="Emissão" valor={formatarData(selecionado.vistoEmissao)} />
                      <CampoLeitura label="Validade" valor={formatarData(selecionado.vistoValidade)} />
                      <CampoLeitura label="Dias de estadia" valor={selecionado.diasEstadia} />
                    </>
                  )}
                  {selecionado.trazBanda && (
                    <div className="sm:col-span-2">
                      <CampoLeitura label="Banda / Materiais trazidos" valor={selecionado.materiaisTrazidos || "Banda completa"} />
                    </div>
                  )}
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 gap-4 text-sm">
                  <CampoEditavel label="Contacto do Manager" value={formPerfil.contactoManager} onChange={(v) => setFormPerfil((f) => ({ ...f, contactoManager: v }))} />
                  <CampoEditavel label="Género" value={formPerfil.genero} onChange={(v) => setFormPerfil((f) => ({ ...f, genero: v }))} />
                  <CampoEditavel label="Restrições Alimentares" value={formPerfil.restricoesAlimentares} onChange={(v) => setFormPerfil((f) => ({ ...f, restricoesAlimentares: v }))} textarea />
                  <CampoEditavel label="Dados Médicos" value={formPerfil.dadosMedicosRestricoes} onChange={(v) => setFormPerfil((f) => ({ ...f, dadosMedicosRestricoes: v }))} textarea />
                  {(selecionado.exterior || selecionado.nacionalidade !== "Moçambique") && (
                    <>
                      <CampoEditavel label="Passaporte" value={formPerfil.passaporteNumero} onChange={(v) => setFormPerfil((f) => ({ ...f, passaporteNumero: v }))} />
                      <CampoEditavel label="Nº Visto" value={formPerfil.vistoNumero} onChange={(v) => setFormPerfil((f) => ({ ...f, vistoNumero: v }))} />
                      <CampoEditavel label="Tipo de Visto" value={formPerfil.vistoTipo} onChange={(v) => setFormPerfil((f) => ({ ...f, vistoTipo: v }))} placeholder="Turístico, Trabalho, etc." />
                      <CampoEditavel label="Data de emissão" value={formPerfil.vistoEmissao} onChange={(v) => setFormPerfil((f) => ({ ...f, vistoEmissao: v }))} type="date" />
                      <CampoEditavel label="Validade" value={formPerfil.vistoValidade} onChange={(v) => setFormPerfil((f) => ({ ...f, vistoValidade: v }))} type="date" />
                      <CampoEditavel label="Dias de estadia" value={formPerfil.diasEstadia} onChange={(v) => setFormPerfil((f) => ({ ...f, diasEstadia: v }))} type="number" />
                    </>
                  )}
                  {selecionado.trazBanda && (
                    <div className="sm:col-span-2">
                      <CampoEditavel label="Materiais trazidos" value={formPerfil.materiaisTrazidos} onChange={(v) => setFormPerfil((f) => ({ ...f, materiaisTrazidos: v }))} />
                    </div>
                  )}
                </div>
              )}
            </Panel>

            <Panel
              title="Histórico de Vindas"
              subtitle="Filtra por período — confirma chegada e gere cronograma por vinda"
              action={
                <div className="flex items-center gap-2">
                  <input type="date" value={periodo.inicio} onChange={(e) => setPeriodo((p) => ({ ...p, inicio: e.target.value }))} className="bg-base-800 border border-base-700 rounded-md text-[11px] text-ink-300 px-2 py-1" />
                  <span className="text-ink-500 text-xs">→</span>
                  <input type="date" value={periodo.fim} onChange={(e) => setPeriodo((p) => ({ ...p, fim: e.target.value }))} className="bg-base-800 border border-base-700 rounded-md text-[11px] text-ink-300 px-2 py-1" />
                </div>
              }
            >
              <div className="space-y-3">
                {vindasDoArtista.map((v) => {
                  const { completo } = vindaCompleta(v);
                  return (
                    <div key={v.id} className="bg-base-800 border border-base-700 rounded-lg p-4">
                      <div className="flex items-start justify-between gap-3 flex-wrap">
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-medium text-ink-100">{v.eventoNome}</p>
                            <StatusPill estado={v.statusOperacao} />
                            {v.artistaConfirmadoChegada ? (
                              <span className="text-[10px] text-signal-green flex items-center gap-0.5">
                                <CheckCircle2 size={11} /> Chegada confirmada
                              </span>
                            ) : v.statusOperacao !== "concluido" && (
                              <span className="text-[10px] text-signal-red flex items-center gap-0.5 bg-signal-red/10 border border-signal-red/30 px-1.5 py-0.5 rounded">
                                <AlertCircle size={11} /> Não chegou
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-ink-500 mt-1 flex items-center gap-1.5">
                            <Calendar size={11} /> {formatarData(v.dataShow)} · {v.horaShow || "hora a confirmar"}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                          {!v.artistaConfirmadoChegada && (
                            <button
                              type="button"
                              onClick={() => handleConfirmarChegada(v)}
                              className="flex items-center gap-1.5 text-xs text-signal-green hover:text-signal-green/80 bg-base-700 px-2.5 py-1.5 rounded-md"
                            >
                              <Check size={12} /> Confirmar chegada
                            </button>
                          )}
                          <button type="button" onClick={() => setVindaCronograma(v)} className="flex items-center gap-1.5 text-xs text-ink-300 hover:text-ink-100 bg-base-700 px-2.5 py-1.5 rounded-md">
                            <Clock size={12} /> Cronograma
                          </button>
                          <button type="button" onClick={() => handleDuplicar(v)} className="flex items-center gap-1.5 text-xs text-ink-300 hover:text-ink-100 bg-base-700 px-2.5 py-1.5 rounded-md">
                            <Copy size={12} /> Duplicar
                          </button>
                          <button
                            type="button"
                            onClick={() => setVindaParaBriefing(v)}
                            className={`flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-md ${
                              completo ? "bg-gold-500 hover:bg-gold-400 text-base-950" : "bg-base-700 text-ink-400"
                            }`}
                          >
                            <FileText size={12} /> Gerar Plano
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-3 text-xs">
                        <div className="flex items-center gap-1.5 text-ink-300">
                          <Plane size={12} className="text-signal-blue" /> {v.vooChegadaNumero || "Voo a confirmar"}
                        </div>
                        <div className="flex items-center gap-1.5 text-ink-300">
                          <Hotel size={12} className="text-signal-blue" /> {v.hotelNome || "Hotel a confirmar"}
                        </div>
                        <div><StatusPill estado={v.statusVisto} /></div>
                        <div className="text-ink-300 tabular">
                          {(v.custoReal || 0).toLocaleString()} / {(v.orcamentoAlocado || 0).toLocaleString()} MZN
                        </div>
                      </div>

                      <div className="mt-3 pt-3 border-t border-base-700">
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <p className="text-xs font-medium text-ink-400">Dados de viagem / visto (por evento)</p>
                          <button
                            type="button"
                            onClick={() => setVindaEditandoVisto(vindaEditandoVisto === v.id ? null : v.id)}
                            className="text-[11px] text-gold-400 hover:text-gold-300 flex items-center gap-1"
                          >
                            <Pencil size={11} /> {vindaEditandoVisto === v.id ? "Fechar" : "Editar visto"}
                          </button>
                        </div>
                        {vindaEditandoVisto === v.id ? (
                          <FormVistoVinda
                            vinda={v}
                            onCancel={() => setVindaEditandoVisto(null)}
                            onSave={(dados) => guardarVistoVinda(v.id, dados)}
                          />
                        ) : (
                          <div className="grid sm:grid-cols-3 gap-2 text-[11px] text-ink-400">
                            <span>Passaporte: {v.passaporteNumero || selecionado.passaporteNumero || "—"}</span>
                            <span>Tipo: {v.vistoTipo || selecionado.vistoTipo || "—"}</span>
                            <span>Nº visto: {v.vistoNumero || selecionado.vistoNumero || "—"}</span>
                            <span>Emissão: {formatarData(v.vistoEmissao || selecionado.vistoEmissao)}</span>
                            <span>Validade: {formatarData(v.vistoValidade)}</span>
                            <span>Estadia: {v.diasEstadia ?? selecionado.diasEstadia ?? "—"} dias</span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
                {vindasDoArtista.length === 0 && (
                  <p className="text-sm text-ink-500 text-center py-6">Nenhuma vinda neste período.</p>
                )}
              </div>
            </Panel>
          </>
        )}
      </div>

      {mostrarFormNovo && (
        <FormNovoArtista paises={paises} onClose={() => setMostrarFormNovo(false)} onSubmit={handleCriarArtista} />
      )}

      {vindaParaBriefing && selecionado && (
        <BriefingModal artista={selecionado} vinda={vindaParaBriefing} onClose={() => setVindaParaBriefing(null)} />
      )}

      {vindaCronograma && selecionado && (
        <ModalCronogramaArtista
          artista={selecionado}
          vinda={vindaCronograma}
          hoteis={hoteis}
          onClose={() => setVindaCronograma(null)}
          onSaved={() => { carregar(); notifyDataChanged(); }}
        />
      )}
    </div>
  );
}

function vindaCompleta(vinda) {
  const faltam = [];
  if (!vinda.vooChegadaNumero) faltam.push("voo");
  if (!vinda.motoristaId) faltam.push("motorista");
  if (!vinda.statusVisto || vinda.statusVisto === "pendente") faltam.push("visto");
  return { completo: faltam.length === 0, faltam };
}

function FormNovoArtista({ paises, onClose, onSubmit }) {
  const [form, setForm] = useState({
    nome: "", nacionalidade: "Moçambique", genero: "Individual", tipoParticipante: "Artista",
    contactoManager: "", restricoesAlimentares: "", dadosMedicosRestricoes: "",
    passaporteNumero: "", vistoNumero: "", vistoTipo: "", vistoValidade: "", trazBanda: false, materiaisTrazidos: "",
  });

  const exterior = form.nacionalidade !== "Moçambique";

  function handleChange(campo, valor) {
    setForm((prev) => ({ ...prev, [campo]: valor }));
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!form.nome.trim()) return;
    onSubmit(form);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <form onSubmit={handleSubmit} onClick={(e) => e.stopPropagation()} className="bg-base-850 border border-base-700 rounded-xl max-w-lg w-full max-h-[88vh] overflow-y-auto rise-in">
        <div className="flex items-center justify-between px-5 py-4 border-b border-base-700">
          <h3 className="font-display text-sm font-semibold text-ink-100">Novo Cadastro de Artista</h3>
          <button type="button" onClick={onClose} className="text-ink-500 hover:text-ink-100"><X size={18} /></button>
        </div>

        <div className="p-5 space-y-4">
          <Campo label="Nome *">
            <input required value={form.nome} onChange={(e) => handleChange("nome", e.target.value)} className={inputCls} />
          </Campo>
          <div className="grid grid-cols-2 gap-3">
            <Campo label="Nacionalidade">
              <select value={form.nacionalidade} onChange={(e) => handleChange("nacionalidade", e.target.value)} className={inputCls}>
                {paises.map((p) => <option key={p}>{p}</option>)}
              </select>
            </Campo>
            <Campo label="Tipo">
              <select value={form.tipoParticipante} onChange={(e) => handleChange("tipoParticipante", e.target.value)} className={inputCls}>
                {["Artista", "Artista Principal", "Artista de Abertura", "Palestrante", "Imprensa", "Técnico"].map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </Campo>
          </div>
          <Campo label="Contacto Manager">
            <input value={form.contactoManager} onChange={(e) => handleChange("contactoManager", e.target.value)} className={inputCls} />
          </Campo>
          {exterior && (
            <div className="grid grid-cols-2 gap-3">
              <Campo label="Passaporte">
                <input value={form.passaporteNumero} onChange={(e) => handleChange("passaporteNumero", e.target.value)} className={inputCls} />
              </Campo>
              <Campo label="Nº Visto">
                <input value={form.vistoNumero} onChange={(e) => handleChange("vistoNumero", e.target.value)} className={inputCls} />
              </Campo>
              <Campo label="Tipo de Visto">
                <input value={form.vistoTipo} onChange={(e) => handleChange("vistoTipo", e.target.value)} className={inputCls} placeholder="Turístico, Trabalho..." />
              </Campo>
              <Campo label="Validade">
                <input type="date" value={form.vistoValidade} onChange={(e) => handleChange("vistoValidade", e.target.value)} className={inputCls} />
              </Campo>
            </div>
          )}
          <Campo label="Restrições Alimentares">
            <textarea value={form.restricoesAlimentares} onChange={(e) => handleChange("restricoesAlimentares", e.target.value)} rows={2} className={`${inputCls} resize-none`} />
          </Campo>
          <label className="flex items-center gap-2 text-sm text-ink-300">
            <input type="checkbox" checked={form.trazBanda} onChange={(e) => handleChange("trazBanda", e.target.checked)} />
            Traz banda / equipamento próprio
          </label>
          {form.trazBanda && (
            <Campo label="Materiais trazidos">
              <input value={form.materiaisTrazidos} onChange={(e) => handleChange("materiaisTrazidos", e.target.value)} className={inputCls} placeholder="Ex: bateria, amplificadores" />
            </Campo>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 px-5 py-4 border-t border-base-700">
          <button type="button" onClick={onClose} className="text-sm text-ink-500 px-3 py-2">Cancelar</button>
          <button type="submit" className="flex items-center gap-1.5 bg-gold-500 hover:bg-gold-400 text-base-950 text-sm font-medium px-4 py-2 rounded-lg">
            <Check size={15} /> Cadastrar
          </button>
        </div>
      </form>
    </div>
  );
}

function ModalCronogramaArtista({ artista, vinda, hoteis, onClose, onSaved }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const data = await tryApi(
          () => api.getCronogramaArtista(artista.id, vinda.id),
          () => ({ cronograma: vinda.cronogramaArtista || [] })
        );
        setItems(data.cronograma?.length ? data.cronograma : [
          { hora: "14:00", atividade: "Recepção no aeroporto", local: "Aeroporto" },
          { hora: "16:00", atividade: "Ensaio / soundcheck", local: "Palco principal" },
          { hora: "19:00", atividade: "Refeição", local: "Restaurante do hotel" },
          { hora: "21:00", atividade: "Show", local: vinda.eventoNome },
        ]);
      } finally {
        setLoading(false);
      }
    })();
  }, [artista.id, vinda]);

  async function handleGuardar() {
    setSaving(true);
    try {
      await api.atualizarCronogramaArtista(artista.id, vinda.id, items);
      onSaved();
      onClose();
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="bg-base-850 border border-base-700 rounded-xl max-w-md w-full rise-in">
        <div className="flex items-center justify-between px-5 py-4 border-b border-base-700">
          <div>
            <h3 className="font-display text-sm font-semibold text-ink-100">Cronograma — {artista.nome}</h3>
            <p className="text-xs text-ink-500">{vinda.eventoNome}</p>
          </div>
          <button type="button" onClick={onClose} className="text-ink-500 hover:text-ink-100"><X size={18} /></button>
        </div>
        <div className="p-5 space-y-3 max-h-[50vh] overflow-y-auto">
          {loading ? (
            <p className="text-sm text-ink-500 text-center py-4">A carregar...</p>
          ) : (
            items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-[70px_1fr] gap-2 text-sm">
                <input value={item.hora || ""} onChange={(e) => {
                  const next = [...items];
                  next[idx] = { ...next[idx], hora: e.target.value };
                  setItems(next);
                }} className="bg-base-800 border border-base-700 rounded px-2 py-1 text-ink-100 text-xs" />
                <div className="space-y-1">
                  <input value={item.atividade || item.titulo || ""} onChange={(e) => {
                    const next = [...items];
                    next[idx] = { ...next[idx], atividade: e.target.value };
                    setItems(next);
                  }} className="w-full bg-base-800 border border-base-700 rounded px-2 py-1 text-ink-100 text-xs" />
                  <input value={item.local || ""} onChange={(e) => {
                    const next = [...items];
                    next[idx] = { ...next[idx], local: e.target.value };
                    setItems(next);
                  }} placeholder="Local" className="w-full bg-base-800 border border-base-700 rounded px-2 py-1 text-ink-500 text-[11px]" />
                </div>
              </div>
            ))
          )}
          {hoteis.length > 0 && (
            <p className="text-[11px] text-ink-500">Hotéis disponíveis: {hoteis.map((h) => h.nome).join(", ")}</p>
          )}
        </div>
        <div className="flex justify-end gap-2 px-5 py-4 border-t border-base-700">
          <button type="button" onClick={onClose} className="text-sm text-ink-500 px-3 py-2">Cancelar</button>
          <button type="button" disabled={saving} onClick={handleGuardar} className="bg-gold-500 hover:bg-gold-400 disabled:opacity-50 text-base-950 text-sm font-medium px-4 py-2 rounded-lg">
            {saving ? "A guardar..." : "Guardar cronograma"}
          </button>
        </div>
      </div>
    </div>
  );
}

const inputCls = "w-full bg-base-800 border border-base-700 rounded-lg px-3 py-2 text-sm text-ink-100 focus:border-gold-500 outline-none";

function StatCard({ label, valor, verde, alerta }) {
  return (
    <div className={`p-3.5 rounded-lg border ${alerta ? "border-signal-red/40 bg-signal-red/5" : "border-base-700 bg-base-850"}`}>
      <p className="text-[11px] text-ink-500 mb-1">{label}</p>
      <p className={`text-xl font-semibold tabular ${verde ? "text-signal-green" : alerta ? "text-signal-red" : "text-ink-100"}`}>{valor}</p>
    </div>
  );
}

function CampoLeitura({ label, valor }) {
  return (
    <div>
      <p className="text-xs text-ink-500 mb-1">{label}</p>
      <p className="text-ink-100">{valor ?? "—"}</p>
    </div>
  );
}

function CampoEditavel({ label, value, onChange, type = "text", textarea, placeholder }) {
  return (
    <div>
      <label className="block text-xs text-ink-500 mb-1">{label}</label>
      {textarea ? (
        <textarea value={value} onChange={(e) => onChange(e.target.value)} rows={2} className={`${inputCls} resize-none`} />
      ) : (
        <input type={type} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className={inputCls} />
      )}
    </div>
  );
}

function FormVistoVinda({ vinda, onCancel, onSave }) {
  const [form, setForm] = useState({
    passaporteNumero: vinda.passaporteNumero || "",
    vistoNumero: vinda.vistoNumero || "",
    vistoTipo: vinda.vistoTipo || "",
    vistoEmissao: vinda.vistoEmissao || "",
    vistoValidade: vinda.vistoValidade || "",
    diasEstadia: vinda.diasEstadia ?? "",
    statusVisto: vinda.statusVisto || "pendente",
    vooChegadaNumero: vinda.vooChegadaNumero || "",
    vooPartidaNumero: vinda.vooPartidaNumero || "",
  });
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave(form);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="grid sm:grid-cols-3 gap-2">
      <CampoEditavel label="Passaporte" value={form.passaporteNumero} onChange={(v) => setForm((f) => ({ ...f, passaporteNumero: v }))} />
      <CampoEditavel label="Nº visto" value={form.vistoNumero} onChange={(v) => setForm((f) => ({ ...f, vistoNumero: v }))} />
      <CampoEditavel label="Tipo" value={form.vistoTipo} onChange={(v) => setForm((f) => ({ ...f, vistoTipo: v }))} />
      <CampoEditavel label="Emissão" value={form.vistoEmissao} onChange={(v) => setForm((f) => ({ ...f, vistoEmissao: v }))} type="date" />
      <CampoEditavel label="Validade" value={form.vistoValidade} onChange={(v) => setForm((f) => ({ ...f, vistoValidade: v }))} type="date" />
      <CampoEditavel label="Dias estadia" value={form.diasEstadia} onChange={(v) => setForm((f) => ({ ...f, diasEstadia: v }))} type="number" />
      <div>
        <label className="block text-xs text-ink-500 mb-1">Estado visto</label>
        <select value={form.statusVisto} onChange={(e) => setForm((f) => ({ ...f, statusVisto: e.target.value }))} className={inputCls}>
          <option value="pendente">Pendente</option>
          <option value="verde">Verde</option>
          <option value="amarelo">Amarelo</option>
          <option value="vermelho">Vermelho</option>
        </select>
      </div>
      <CampoEditavel label="Voo chegada" value={form.vooChegadaNumero} onChange={(v) => setForm((f) => ({ ...f, vooChegadaNumero: v }))} />
      <CampoEditavel label="Voo partida" value={form.vooPartidaNumero} onChange={(v) => setForm((f) => ({ ...f, vooPartidaNumero: v }))} />
      <div className="sm:col-span-3 flex justify-end gap-2 pt-1">
        <button type="button" onClick={onCancel} className="text-xs text-ink-500 px-2 py-1">Cancelar</button>
        <button type="submit" disabled={saving} className="text-xs bg-gold-500 text-base-950 px-3 py-1.5 rounded-md disabled:opacity-50">
          {saving ? "A guardar..." : "Guardar visto/viagem"}
        </button>
      </div>
    </form>
  );
}

function Campo({ label, children }) {
  return (
    <div>
      <label className="block text-xs text-ink-500 mb-1.5">{label}</label>
      {children}
    </div>
  );
}
