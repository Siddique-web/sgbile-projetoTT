import { useCallback, useEffect, useState } from "react";
import { Plus, Plane, Users2, X, Check, Loader2, CheckCircle2 } from "lucide-react";
import { Panel, StatusPill } from "../components/ui";
import { api } from "../lib/api";
import { tryApi } from "../lib/apiHelper";
import { comitivas as comitivasMock } from "../data/mockData";
import { useAppData } from "../context/AppDataContext";

const TIPOS = ["Artista Principal", "Artista de Abertura", "Imprensa", "Técnica", "Palestrante", "Stakeholder", "VIP"];

export default function Comitivas() {
  const { notifyDataChanged } = useAppData();
  const [comitivas, setComitivas] = useState([]);
  const [eventos, setEventos] = useState([]);
  const [artistas, setArtistas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [mostrarForm, setMostrarForm] = useState(false);
  const [confirmandoId, setConfirmandoId] = useState(null);
  const [modalConfirmar, setModalConfirmar] = useState(null);

  const carregar = useCallback(async () => {
    setLoading(true);
    try {
      const [c, e, a] = await Promise.all([
        tryApi(() => api.getComitivas(), () => comitivasMock),
        tryApi(() => api.getEventos(), () => []),
        tryApi(() => api.getArtistas(), () => []),
      ]);
      setComitivas(c);
      setEventos(e);
      setArtistas(a);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    carregar();
  }, [carregar]);

  async function handleCriar(dados) {
    await api.criarComitiva(dados);
    setMostrarForm(false);
    await carregar();
    notifyDataChanged();
  }

  async function handleConfirmar(comitiva, artistaId) {
    setConfirmandoId(comitiva.id);
    try {
      await api.confirmarComitiva(comitiva.id, {
        artistaId: artistaId ? Number(artistaId) : undefined,
        eventoId: comitiva.eventoId,
      });
      await carregar();
      notifyDataChanged();
    } catch (err) {
      alert(err.message);
    } finally {
      setConfirmandoId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <p className="text-sm text-ink-500 max-w-xl">
          Cadastro dinâmico de comitivas — artistas, imprensa, técnicos e palestrantes, com papéis, stakeholders e confirmação de vinda.
        </p>
        <button
          type="button"
          onClick={() => setMostrarForm(true)}
          className="shrink-0 flex items-center gap-1.5 bg-gold-500 hover:bg-gold-400 text-base-950 text-sm font-medium px-3.5 py-2 rounded-lg transition-colors"
        >
          <Plus size={15} /> Nova Comitiva
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16 text-ink-500 gap-2">
          <Loader2 size={18} className="animate-spin" /> A carregar comitivas...
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {comitivas.map((c) => (
            <div key={c.id} className="relative bg-base-850 border border-base-700 rounded-xl p-5 overflow-hidden rise-in">
              <span
                className={`absolute left-0 top-0 bottom-0 w-1 ${
                  c.estado === "critico" ? "bg-signal-red" : c.estado === "atencao" ? "bg-signal-amber" : "bg-signal-green"
                }`}
              />
              <div className="flex items-start justify-between gap-2 mb-3">
                <div>
                  <p className="font-display font-semibold text-ink-100">{c.nome}</p>
                  <p className="text-xs text-ink-500">{c.tipo}</p>
                  {c.eventoId && (
                    <p className="text-[11px] text-signal-blue mt-0.5">
                      Evento #{c.eventoId}
                    </p>
                  )}
                </div>
                <StatusPill estado={c.estado} pulse={c.estado === "critico"} />
              </div>
              <div className="flex items-center gap-4 text-xs text-ink-500 mb-3">
                <span className="flex items-center gap-1.5">
                  <Users2 size={13} /> {c.membros} pessoas
                </span>
                <span>{c.origem || c.origemViagem}</span>
              </div>
              {(c.papeis?.length > 0 || c.stakeholders?.length > 0) && (
                <div className="flex flex-wrap gap-1 mb-3">
                  {(c.papeis || []).map((p) => (
                    <span key={p} className="text-[10px] bg-base-800 text-ink-400 px-2 py-0.5 rounded">{p}</span>
                  ))}
                  {(c.stakeholders || []).map((s) => (
                    <span key={s} className="text-[10px] bg-gold-500/10 text-gold-400 px-2 py-0.5 rounded">{s}</span>
                  ))}
                </div>
              )}
              <div className="flex items-center gap-1.5 text-xs text-ink-300 bg-base-800 rounded-md px-2.5 py-1.5 w-fit mb-3">
                <Plane size={12} className="text-signal-blue" />
                Chegada: {c.chegada || c.horaChegadaPrevista || "A confirmar"}
              </div>
              {c.confirmada ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-signal-green bg-signal-green/10 border border-signal-green/30 px-3 py-2 rounded-lg">
                  <CheckCircle2 size={14} /> Comitiva confirmada
                </span>
              ) : (
                <button
                  type="button"
                  disabled={confirmandoId === c.id}
                  onClick={() => setModalConfirmar(c)}
                  className="w-full flex items-center justify-center gap-2 text-sm font-semibold bg-gold-500 hover:bg-gold-400 disabled:opacity-60 text-base-950 px-4 py-2.5 rounded-lg shadow-lg shadow-gold-500/20 transition-all"
                >
                  {confirmandoId === c.id ? (
                    <><Loader2 size={15} className="animate-spin" /> A confirmar...</>
                  ) : (
                    <><CheckCircle2 size={15} /> Confirmar comitiva / Registar vinda</>
                  )}
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      <Panel title="Atributos Dinâmicos por Tipo de Participante" subtitle="Configuração do tenant Investimento Rego Services">
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
          {[
            { tipo: "Artista", campos: ["Instrumento principal", "Rider técnico", "Restrição alimentar"] },
            { tipo: "Imprensa", campos: ["Veículo de comunicação", "Credencial de acesso", "Equipamento de filmagem"] },
            { tipo: "Técnico", campos: ["Especialidade", "Certificações", "Turno de trabalho"] },
            { tipo: "Palestrante", campos: ["Tema da palestra", "Necessidade de tradução", "Material de apoio"] },
          ].map((g) => (
            <div key={g.tipo} className="bg-base-800 rounded-lg p-4 border border-base-700">
              <p className="font-medium text-ink-100 mb-2">{g.tipo}</p>
              <ul className="space-y-1">
                {g.campos.map((campo) => (
                  <li key={campo} className="text-xs text-ink-500">· {campo}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Panel>

      {modalConfirmar && (
        <ModalConfirmarComitiva
          comitiva={modalConfirmar}
          artistas={artistas}
          eventos={eventos}
          onClose={() => setModalConfirmar(null)}
          onConfirmar={async (artistaId) => {
            setConfirmandoId(modalConfirmar.id);
            try {
              await handleConfirmar(modalConfirmar, artistaId);
              setModalConfirmar(null);
            } finally {
              setConfirmandoId(null);
            }
          }}
          aConfirmar={confirmandoId === modalConfirmar.id}
        />
      )}

      {mostrarForm && (
        <FormNovaComitiva
          eventos={eventos}
          onClose={() => setMostrarForm(false)}
          onSubmit={handleCriar}
        />
      )}
    </div>
  );
}

function ModalConfirmarComitiva({ comitiva, artistas, eventos, onClose, onConfirmar, aConfirmar }) {
  const [artistaId, setArtistaId] = useState("");
  const tiposArtista = ["Artista Principal", "Artista de Abertura", "Artista"];
  const mostrarArtista = tiposArtista.some((t) => comitiva.tipo?.includes(t.split(" ")[0]) || comitiva.tipo === t);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="bg-base-850 border border-base-700 rounded-xl max-w-md w-full p-5 rise-in">
        <h3 className="font-display font-semibold text-ink-100 mb-2">Confirmar comitiva</h3>
        <p className="text-sm text-ink-500 mb-4">
          Confirma a comitiva <strong className="text-ink-300">{comitiva.nome}</strong>
          {comitiva.eventoId ? ` para o evento #${comitiva.eventoId}` : ""}.
          {mostrarArtista ? " Opcionalmente associa um artista para registar a vinda." : ""}
        </p>
        {mostrarArtista && (
          <div className="mb-4">
            <label className="block text-xs text-ink-500 mb-1.5">Artista a associar (opcional)</label>
            <select value={artistaId} onChange={(e) => setArtistaId(e.target.value)} className={inputCls}>
              <option value="">Sem artista / só confirmar comitiva</option>
              {artistas.map((a) => <option key={a.id} value={a.id}>{a.nome} · {a.nacionalidade}</option>)}
            </select>
          </div>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="text-sm text-ink-500 px-3 py-2">Cancelar</button>
          <button
            type="button"
            disabled={aConfirmar}
            onClick={() => onConfirmar(artistaId || undefined)}
            className="flex items-center gap-1.5 bg-gold-500 hover:bg-gold-400 text-base-950 text-sm font-semibold px-4 py-2 rounded-lg disabled:opacity-50"
          >
            {aConfirmar ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
            Confirmar
          </button>
        </div>
      </div>
    </div>
  );
}

function FormNovaComitiva({ eventos, onClose, onSubmit }) {
  const [form, setForm] = useState({
    nome: "", tipo: "Artista Principal", origem: "", origemViagem: "",
    membros: 1, chegada: "", horaChegadaPrevista: "", eventoId: "",
    papeis: "", stakeholders: "", descricao: "",
  });
  const [submitting, setSubmitting] = useState(false);

  function handleChange(campo, valor) {
    setForm((prev) => ({ ...prev, [campo]: valor }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.nome.trim()) return;
    setSubmitting(true);
    try {
      await onSubmit({
        ...form,
        membros: Number(form.membros) || 1,
        eventoId: form.eventoId ? Number(form.eventoId) : null,
        horaChegadaPrevista: form.horaChegadaPrevista || form.chegada || null,
        papeis: form.papeis.split(",").map((s) => s.trim()).filter(Boolean),
        stakeholders: form.stakeholders.split(",").map((s) => s.trim()).filter(Boolean),
      });
    } catch (err) {
      alert(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="bg-base-850 border border-base-700 rounded-xl max-w-lg w-full max-h-[88vh] overflow-y-auto rise-in"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-base-700">
          <h3 className="font-display text-sm font-semibold text-ink-100">Nova Comitiva</h3>
          <button type="button" onClick={onClose} className="text-ink-500 hover:text-ink-100">
            <X size={18} />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <Campo label="Nome da comitiva *">
            <input required value={form.nome} onChange={(e) => handleChange("nome", e.target.value)} className={inputCls} placeholder="Ex: Banda Kalema" />
          </Campo>
          <div className="grid grid-cols-2 gap-3">
            <Campo label="Tipo">
              <select value={form.tipo} onChange={(e) => handleChange("tipo", e.target.value)} className={inputCls}>
                {TIPOS.map((t) => <option key={t}>{t}</option>)}
              </select>
            </Campo>
            <Campo label="Nº pessoas">
              <input type="number" min={1} value={form.membros} onChange={(e) => handleChange("membros", e.target.value)} className={inputCls} />
            </Campo>
          </div>
          <Campo label="Origem / País">
            <input value={form.origem} onChange={(e) => handleChange("origem", e.target.value)} className={inputCls} placeholder="Ex: Angola" />
          </Campo>
          <Campo label="Origem da viagem (detalhe)">
            <input value={form.origemViagem} onChange={(e) => handleChange("origemViagem", e.target.value)} className={inputCls} placeholder="Ex: Aeroporto de Luanda" />
          </Campo>
          <Campo label="Hora chegada prevista">
            <input type="datetime-local" value={form.horaChegadaPrevista} onChange={(e) => handleChange("horaChegadaPrevista", e.target.value)} className={inputCls} />
          </Campo>
          <Campo label="Evento vinculado">
            <select value={form.eventoId} onChange={(e) => handleChange("eventoId", e.target.value)} className={inputCls}>
              <option value="">Sem evento</option>
              {eventos.map((ev) => (
                <option key={ev.id} value={ev.id}>{ev.nome}</option>
              ))}
            </select>
          </Campo>
          <Campo label="Papéis (separados por vírgula)">
            <input value={form.papeis} onChange={(e) => handleChange("papeis", e.target.value)} className={inputCls} placeholder="Ex: vocalista, guitarrista" />
          </Campo>
          <Campo label="Stakeholders (separados por vírgula)">
            <input value={form.stakeholders} onChange={(e) => handleChange("stakeholders", e.target.value)} className={inputCls} placeholder="Ex: manager, produtor" />
          </Campo>
          <Campo label="Descrição">
            <textarea value={form.descricao} onChange={(e) => handleChange("descricao", e.target.value)} rows={2} className={`${inputCls} resize-none`} />
          </Campo>
        </div>

        <div className="flex items-center justify-end gap-3 px-5 py-4 border-t border-base-700">
          <button type="button" onClick={onClose} className="text-sm text-ink-500 hover:text-ink-300 px-3 py-2">Cancelar</button>
          <button type="submit" disabled={submitting} className="flex items-center gap-1.5 bg-gold-500 hover:bg-gold-400 disabled:opacity-50 text-base-950 text-sm font-medium px-4 py-2 rounded-lg">
            <Check size={15} /> {submitting ? "A guardar..." : "Criar Comitiva"}
          </button>
        </div>
      </form>
    </div>
  );
}

const inputCls = "w-full bg-base-800 border border-base-700 rounded-lg px-3 py-2 text-sm text-ink-100 focus:border-gold-500 outline-none";

function Campo({ label, children }) {
  return (
    <div>
      <label className="block text-xs text-ink-500 mb-1.5">{label}</label>
      {children}
    </div>
  );
}
