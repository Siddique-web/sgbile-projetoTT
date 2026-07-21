import { useCallback, useEffect, useState } from "react";
import { Car, MapPin, Plus, X, Check, Link2, RefreshCw } from "lucide-react";
import { Panel, StatusPill } from "../components/ui";
import { api } from "../lib/api";
import { tryApi } from "../lib/apiHelper";
import { motoristas as motoristasMock, eventos as eventosMock } from "../data/mockData";
import { useToast } from "../context/ToastContext";

const FUNCOES_FALLBACK = [
  { valor: "AEROPORTO_HOTEL", label: "Aeroporto → Hotel" },
  { valor: "HOTEL_ENSAIO", label: "Hotel → Ensaio/Soundcheck" },
  { valor: "ENSAIO_RESTAURANTE", label: "Ensaio → Restaurante" },
  { valor: "RESTAURANTE_RECINTO", label: "Restaurante → Recinto do Evento" },
  { valor: "HOTEL_RECINTO", label: "Hotel → Recinto do Evento" },
  { valor: "RECINTO_HOTEL", label: "Recinto → Hotel" },
  { valor: "HOTEL_AEROPORTO", label: "Hotel → Aeroporto" },
  { valor: "OUTRO", label: "Outra rota / transfer avulso" },
];

const inputCls = "w-full bg-base-800 border border-base-700 rounded-lg px-3 py-2 text-sm text-ink-100 focus:border-gold-500 outline-none";

export default function Motoristas() {
  const toast = useToast();
  const [motoristas, setMotoristas] = useState(motoristasMock);
  const [eventos, setEventos] = useState(eventosMock);
  const [artistas, setArtistas] = useState([]);
  const [integrantes, setIntegrantes] = useState([]);
  const [funcoes, setFuncoes] = useState(FUNCOES_FALLBACK);
  const [alocacoesPorEvento, setAlocacoesPorEvento] = useState({});
  const [mostrarForm, setMostrarForm] = useState(false);
  const [motoristaAssociar, setMotoristaAssociar] = useState(null);
  const [form, setForm] = useState({
    nome: "", contacto: "", email: "", cartaConducao: "",
    veiculo: "", veiculoPadrao: "", marcaPadrao: "", modeloPadrao: "", corPadrao: "",
  });
  const [assocForm, setAssocForm] = useState({ eventoId: "", funcao: "AEROPORTO_HOTEL", beneficiario: "", horaRecolha: "", localRecolha: "", observacoes: "" });

  const carregar = useCallback(async () => {
    const [m, e, a, i, cat] = await Promise.all([
      tryApi(() => api.getMotoristas(), () => motoristasMock),
      tryApi(() => api.getEventos(), () => eventosMock),
      tryApi(() => api.getArtistas(), () => []),
      tryApi(() => api.getIntegrantes(), () => []),
      tryApi(() => api.getCatalogo(), () => ({ funcoesMotorista: FUNCOES_FALLBACK })),
    ]);
    setMotoristas(m);
    setEventos(e?.eventos || e || eventosMock);
    setArtistas(a?.artistas || a || []);
    setIntegrantes(i?.integrantes || i || []);
    setFuncoes(cat?.funcoesMotorista?.length ? cat.funcoesMotorista : FUNCOES_FALLBACK);
  }, []);

  const carregarAlocacoesDoEvento = useCallback(async (eventoId) => {
    if (!eventoId) return;
    const lista = await tryApi(() => api.getMotoristasEvento(eventoId), () => []);
    setAlocacoesPorEvento((prev) => ({ ...prev, [eventoId]: lista }));
  }, []);

  useEffect(() => { carregar(); }, [carregar]);

  useEffect(() => {
    // Carrega as alocações de todos os eventos visíveis para mostrar quem
    // cada motorista está a transportar e em que rota, na escala do dia.
    (eventos || []).forEach((e) => carregarAlocacoesDoEvento(e.id));
  }, [eventos, carregarAlocacoesDoEvento]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.nome.trim() || !form.contacto.trim()) return;
    try {
      const novo = await tryApi(
        () => api.criarMotorista(form),
        () => ({
          id: Math.max(0, ...motoristas.map((m) => m.id)) + 1,
          ...form,
          transfers: 0,
          proximos: "A definir",
          estado: "aguardando",
        })
      );
      setMotoristas((prev) => [...prev, novo]);
      setMostrarForm(false);
      setForm({ nome: "", contacto: "", email: "", cartaConducao: "", veiculo: "", veiculoPadrao: "", marcaPadrao: "", modeloPadrao: "", corPadrao: "" });
    } catch (err) {
      toast.push("erro", err.message);
    }
  }

  function abrirAssociar(motorista) {
    setMotoristaAssociar(motorista);
    setAssocForm({ eventoId: eventos?.[0]?.id || "", funcao: "AEROPORTO_HOTEL", beneficiario: "", horaRecolha: "", localRecolha: "", observacoes: "" });
  }

  async function handleAssociar(e) {
    e.preventDefault();
    if (!assocForm.eventoId) return;
    const [tipo, id] = (assocForm.beneficiario || "").split(":");
    try {
      await api.alocarMotoristaEvento(assocForm.eventoId, {
        motoristaId: motoristaAssociar.id,
        funcao: assocForm.funcao,
        artistaId: tipo === "artista" ? Number(id) : null,
        integranteId: tipo === "integrante" ? Number(id) : null,
        horaRecolha: assocForm.horaRecolha || null,
        localRecolha: assocForm.localRecolha,
        observacoes: assocForm.observacoes,
      });
      await carregarAlocacoesDoEvento(assocForm.eventoId);
      setMotoristaAssociar(null);
    } catch (err) {
      toast.push("erro", err.conflitos ? "Conflito de escala: motorista já alocado num período próximo." : err.message);
    }
  }

  async function alterarStatusViagem(eventoId, alocacaoId, statusViagem) {
    try {
      await api.atualizarStatusViagemMotorista(eventoId, alocacaoId, { statusViagem });
      await carregarAlocacoesDoEvento(eventoId);
    } catch (err) {
      toast.push("erro", err.message);
    }
  }

  const funcaoLabel = (valor) => funcoes.find((f) => f.valor === valor)?.label || valor;
  const todasAlocacoes = Object.entries(alocacoesPorEvento).flatMap(([eventoId, lista]) =>
    (lista || []).map((a) => ({ ...a, eventoId: Number(eventoId), eventoNome: eventos.find((e) => e.id === Number(eventoId))?.nome }))
  );

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <p className="text-sm text-ink-500 max-w-xl">
          Cadastra o motorista uma vez e depois associa-o a qualquer evento especificando exatamente a função que vai
          desempenhar (ex: Aeroporto → Hotel, Hotel → Ensaio) — isso alimenta automaticamente o cronograma e os relatórios.
        </p>
        <button
          onClick={() => setMostrarForm(true)}
          className="shrink-0 flex items-center gap-1.5 bg-gold-500 hover:bg-gold-400 text-base-950 text-sm font-medium px-3.5 py-2 rounded-lg transition-colors"
        >
          <Plus size={15} /> Novo Motorista
        </button>
      </div>

      <div className="grid lg:grid-cols-1 gap-5">
        <Panel title="Cadastro de Motoristas" subtitle="Disponíveis para associar a eventos — estados actualizados em tempo real">
          <div className="space-y-3">
            {motoristas.map((m) => (
              <div key={m.id} className="flex items-center justify-between gap-3 bg-base-800 rounded-lg p-4 border border-base-700 flex-wrap">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-base-700 flex items-center justify-center shrink-0">
                    <Car size={16} className="text-gold-400" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-ink-100">{m.nome}</p>
                    <p className="text-xs text-ink-500">{m.veiculo || `${m.marcaPadrao || ""} ${m.modeloPadrao || ""}`.trim() || "Viatura a definir"}</p>
                    {m.cartaConducao && <p className="text-[10px] text-ink-500 mt-0.5">Carta: {m.cartaConducao}</p>}
                    {m.contacto && <p className="text-[10px] text-ink-500">{m.contacto}</p>}
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <StatusPill estado={m.estado} pulse={m.estado === "atraso"} />
                  <button
                    onClick={() => abrirAssociar(m)}
                    className="flex items-center gap-1.5 text-xs font-medium text-gold-400 hover:text-gold-300 border border-gold-500/30 rounded-lg px-2.5 py-1.5"
                  >
                    <Link2 size={12} /> Associar a evento
                  </button>
                </div>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      <Panel title="Alocações Activas por Evento" subtitle="Função, beneficiário e status de viagem em tempo real — alimenta cronogramas e relatórios">
        <div className="space-y-2.5">
          {todasAlocacoes.length === 0 && <p className="text-sm text-ink-500">Nenhuma alocação registada ainda.</p>}
          {todasAlocacoes.map((a) => {
            const motorista = motoristas.find((m) => m.id === a.motoristaId) || a.motorista;
            const beneficiario = artistas.find((x) => x.id === a.artistaId) || integrantes.find((x) => x.id === a.integranteId) || a.beneficiario;
            return (
              <div key={`${a.eventoId}-${a.id}`} className="flex items-center justify-between gap-3 bg-base-800 rounded-lg p-3.5 border border-base-700 flex-wrap">
                <div className="min-w-0">
                  <p className="text-sm text-ink-100 font-medium">{funcaoLabel(a.funcao)} — {motorista?.nome || "Motorista"}</p>
                  <p className="text-xs text-ink-500 mt-0.5">
                    {a.eventoNome} {beneficiario ? `· ${beneficiario.nome}` : ""} {a.horaRecolha ? `· ${new Date(a.horaRecolha).toLocaleString("pt-PT")}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <StatusPill estado={a.statusViagem === "concluido" ? "concluido" : a.statusViagem === "em_rota" ? "em_rota" : a.statusViagem === "atrasado" ? "atraso" : "aguardando"} />
                  <select
                    value={a.statusViagem || "aguardando"}
                    onChange={(ev) => alterarStatusViagem(a.eventoId, a.id, ev.target.value)}
                    className="bg-base-900 border border-base-700 rounded-md text-xs text-ink-200 px-2 py-1"
                  >
                    <option value="aguardando">Aguardando</option>
                    <option value="em_rota">Em rota</option>
                    <option value="concluido">Concluído</option>
                    <option value="atrasado">Atrasado</option>
                  </select>
                </div>
              </div>
            );
          })}
        </div>
      </Panel>

      {mostrarForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={() => setMostrarForm(false)}>
          <form
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="bg-base-850 border border-base-700 rounded-xl max-w-lg w-full max-h-[88vh] overflow-y-auto rise-in"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-base-700">
              <h3 className="font-display text-sm font-semibold text-ink-100">Cadastrar Motorista</h3>
              <button type="button" onClick={() => setMostrarForm(false)} className="text-ink-500 hover:text-ink-100">
                <X size={18} />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <Campo label="Nome completo *">
                <input required value={form.nome} onChange={(e) => setForm((f) => ({ ...f, nome: e.target.value }))} className={inputCls} />
              </Campo>
              <Campo label="Contacto telefónico *">
                <input required value={form.contacto} onChange={(e) => setForm((f) => ({ ...f, contacto: e.target.value }))} className={inputCls} placeholder="+258 8X XXX XXXX" />
              </Campo>
              <Campo label="Email">
                <input type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} className={inputCls} />
              </Campo>
              <Campo label="Carta de condução">
                <input value={form.cartaConducao} onChange={(e) => setForm((f) => ({ ...f, cartaConducao: e.target.value }))} className={inputCls} placeholder="Categoria B/C — validade" />
              </Campo>
              <div className="grid grid-cols-2 gap-3">
                <Campo label="Marca (viatura padrão)">
                  <input value={form.marcaPadrao} onChange={(e) => setForm((f) => ({ ...f, marcaPadrao: e.target.value }))} className={inputCls} />
                </Campo>
                <Campo label="Modelo">
                  <input value={form.modeloPadrao} onChange={(e) => setForm((f) => ({ ...f, modeloPadrao: e.target.value }))} className={inputCls} />
                </Campo>
                <Campo label="Cor">
                  <input value={form.corPadrao} onChange={(e) => setForm((f) => ({ ...f, corPadrao: e.target.value }))} className={inputCls} />
                </Campo>
                <Campo label="Matrícula padrão">
                  <input value={form.veiculoPadrao} onChange={(e) => setForm((f) => ({ ...f, veiculoPadrao: e.target.value, veiculo: e.target.value }))} className={inputCls} placeholder="MZ-XX-XX" />
                </Campo>
              </div>
            </div>
            <div className="flex justify-end gap-3 px-5 py-4 border-t border-base-700">
              <button type="button" onClick={() => setMostrarForm(false)} className="text-sm text-ink-500 px-3 py-2">Cancelar</button>
              <button type="submit" className="flex items-center gap-1.5 bg-gold-500 hover:bg-gold-400 text-base-950 text-sm font-medium px-4 py-2 rounded-lg">
                <Check size={15} /> Cadastrar
              </button>
            </div>
          </form>
        </div>
      )}

      {motoristaAssociar && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={() => setMotoristaAssociar(null)}>
          <form
            onSubmit={handleAssociar}
            onClick={(e) => e.stopPropagation()}
            className="bg-base-850 border border-base-700 rounded-xl max-w-lg w-full max-h-[88vh] overflow-y-auto rise-in"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-base-700">
              <h3 className="font-display text-sm font-semibold text-ink-100">Associar {motoristaAssociar.nome} a um evento</h3>
              <button type="button" onClick={() => setMotoristaAssociar(null)} className="text-ink-500 hover:text-ink-100">
                <X size={18} />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <Campo label="Evento *">
                <select required value={assocForm.eventoId} onChange={(e) => setAssocForm((f) => ({ ...f, eventoId: e.target.value }))} className={inputCls}>
                  <option value="">Seleciona um evento…</option>
                  {eventos.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}
                </select>
              </Campo>
              <Campo label="Função da rota *">
                <select required value={assocForm.funcao} onChange={(e) => setAssocForm((f) => ({ ...f, funcao: e.target.value }))} className={inputCls}>
                  {funcoes.map((f) => <option key={f.valor} value={f.valor}>{f.label}</option>)}
                </select>
              </Campo>
              <Campo label="Quem vai transportar (artista / integrante)">
                <select value={assocForm.beneficiario} onChange={(e) => setAssocForm((f) => ({ ...f, beneficiario: e.target.value }))} className={inputCls}>
                  <option value="">Nenhum específico</option>
                  {artistas.map((a) => <option key={`artista:${a.id}`} value={`artista:${a.id}`}>Artista — {a.nome}</option>)}
                  {integrantes.map((i) => <option key={`integrante:${i.id}`} value={`integrante:${i.id}`}>Integrante — {i.nome}</option>)}
                </select>
              </Campo>
              <div className="grid grid-cols-2 gap-3">
                <Campo label="Data/hora da recolha">
                  <input type="datetime-local" value={assocForm.horaRecolha} onChange={(e) => setAssocForm((f) => ({ ...f, horaRecolha: e.target.value }))} className={inputCls} />
                </Campo>
                <Campo label="Local de recolha">
                  <input value={assocForm.localRecolha} onChange={(e) => setAssocForm((f) => ({ ...f, localRecolha: e.target.value }))} className={inputCls} placeholder="Ex: Aeroporto da Beira" />
                </Campo>
              </div>
              <Campo label="Observações">
                <textarea value={assocForm.observacoes} onChange={(e) => setAssocForm((f) => ({ ...f, observacoes: e.target.value }))} className={inputCls} rows={2} />
              </Campo>
            </div>
            <div className="flex justify-end gap-3 px-5 py-4 border-t border-base-700">
              <button type="button" onClick={() => setMotoristaAssociar(null)} className="text-sm text-ink-500 px-3 py-2">Cancelar</button>
              <button type="submit" className="flex items-center gap-1.5 bg-gold-500 hover:bg-gold-400 text-base-950 text-sm font-medium px-4 py-2 rounded-lg">
                <RefreshCw size={15} /> Associar
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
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
