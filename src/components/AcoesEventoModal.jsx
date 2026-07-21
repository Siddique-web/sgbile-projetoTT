import { useCallback, useEffect, useMemo, useState } from "react";
import {
  X, Package, Users, Car, Plus, Check, Trash2, Clock, Link2,
  CalendarClock, Loader2, FileSpreadsheet, FileText,
} from "lucide-react";
import { ChecklistStatusPill } from "./ui";
import { api } from "../lib/api";
import { useAppData } from "../context/AppDataContext";

const TAB_ITEMS = [
  { id: "materiais", label: "Materiais & Ferramentas", icon: Package },
  { id: "integrantes", label: "Integrantes", icon: Users },
  { id: "motoristas", label: "Motoristas & Viaturas", icon: Car },
];

const MODALIDADES = ["CACHEFIXO", "HORA", "DIA", "ALUGADO"];
const UNIDADES = ["UNIDADE", "HORA", "DIA"];

function calcularCustoRecursoLocal(r) {
  if (r.tipoPropriedade !== "ALUGADO") return 0;
  const unit = Number(r.orcamentoUnitario ?? r.custoAluguer) || 0;
  const qty = Number(r.quantidadeNecessaria) || 1;
  const unidade = r.unidadeCobranca || "UNIDADE";
  if (unidade === "HORA") return unit * qty * (Number(r.tempoAluguerHoras) || 1);
  if (unidade === "DIA") {
    const dias = Number(r.tempoAluguerDias) || (r.tempoAluguerHoras ? Math.ceil(Number(r.tempoAluguerHoras) / 24) : 1);
    return unit * qty * dias;
  }
  return unit * qty;
}

function calcularCustoIntegranteLocal(i) {
  const modalidade = i.modalidadeRemuneracao || "CACHEFIXO";
  const valorUnit = Number(i.valorUnitario ?? i.valorAReceber) || 0;
  if (modalidade === "HORA") return valorUnit * (Number(i.tempoHoras) || 1);
  if (modalidade === "DIA") return valorUnit * (Number(i.tempoDias) || 1);
  if (modalidade === "ALUGADO") {
    const horas = Number(i.tempoHoras) || 0;
    return horas > 0 ? valorUnit * horas : valorUnit * (Number(i.tempoDias) || 1);
  }
  return valorUnit;
}
const TIPOS_INTEGRANTE = ["ARTISTA", "FUNCIONARIO", "PALESTRANTE", "TECNICO", "VIP", "CONVIDADO", "STAKEHOLDER", "ARBITRO", "MOTORISTA"];

function formatarMZN(val) {
  return `${(Number(val) || 0).toLocaleString()} MZN`;
}

// Em vez de mostrar literalmente o código da unidade de cobrança (ex:
// "UNIDADE"), devolve quantas unidades foram de facto alugadas/compradas/
// próprias — a informação que a direção realmente quer ver de relance.
function descreverQuantidade(r) {
  const qtd = Number(r.quantidadeNecessaria) || 1;
  const rotulo = qtd === 1 ? "unidade" : "unidades";
  if (r.tipoPropriedade === "ALUGADO") {
    if (r.unidadeCobranca === "HORA" && r.tempoAluguerHoras) return `${qtd} ${rotulo} · ${r.tempoAluguerHoras}h cada`;
    if (r.unidadeCobranca === "DIA" && r.tempoAluguerDias) return `${qtd} ${rotulo} · ${r.tempoAluguerDias}d cada`;
  }
  return `${qtd} ${rotulo}`;
}

function formatarDataHora(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("pt-PT", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

export default function AcoesEventoModal({ evento, onClose, onRefresh }) {
  const { notifyDataChanged } = useAppData();
  const [tab, setTab] = useState("materiais");
  const [loading, setLoading] = useState(true);
  const [cronograma, setCronograma] = useState(null);
  const [mostrarCronograma, setMostrarCronograma] = useState(false);

  const [recursos, setRecursos] = useState([]);
  const [integrantesEvento, setIntegrantesEvento] = useState([]);
  const [motoristasEvento, setMotoristasEvento] = useState([]);
  const [integrantes, setIntegrantes] = useState([]);
  const [motoristas, setMotoristas] = useState([]);
  const [comitivas, setComitivas] = useState([]);
  const [catalogo, setCatalogo] = useState([]);
  const [financeiro, setFinanceiro] = useState(null);

  const [formMaterial, setFormMaterial] = useState({
    nomeItem: "", categoria: "Geral", tipoPropriedade: "PROPRIO",
    orcamentoUnitario: "", unidadeCobranca: "UNIDADE",
    tempoAluguerHoras: "", tempoAluguerDias: "", quantidadeNecessaria: 1,
    dataEntregaPrevista: "", valorCompra: "", fornecedor: "",
  });
  const [formIntegrante, setFormIntegrante] = useState({
    integranteId: "", funcaoNoEvento: "", tipoContrato: "TEMPORARIO",
    modalidadeRemuneracao: "CACHEFIXO", valorUnitario: "", tempoHoras: "", tempoDias: "",
    comitivaId: "", descricaoTrabalho: "",
  });
  const [formMotorista, setFormMotorista] = useState({
    motoristaId: "", marca: "", modelo: "", cor: "", matricula: "",
    horaRecolha: "", localRecolha: "", observacoes: "",
  });
  const [novoIntegrante, setNovoIntegrante] = useState({ nome: "", tipoIntegrante: "STAKEHOLDER", nacionalidade: "", contacto: "" });

  const carregar = useCallback(async () => {
    if (!evento?.id) return;
    setLoading(true);
    try {
      const [resRec, resInt, resMot, resCat, resCom, resFin, resInteg] = await Promise.all([
        api.getRecursosAlocadosEvento(evento.id),
        api.getIntegrantesEvento(evento.id),
        api.getMotoristasEvento(evento.id),
        api.getRecursos(),
        api.getComitivas(),
        api.getResumoFinanceiroEvento(evento.id),
        api.getIntegrantes(),
      ]);
      setRecursos(resRec);
      setIntegrantesEvento(resInt);
      setMotoristasEvento(resMot);
      setCatalogo(resCat);
      setComitivas(resCom);
      setFinanceiro(resFin.financeiro);
      setIntegrantes(resInteg);
      const mot = await api.getMotoristas();
      setMotoristas(mot);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [evento?.id]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const totalAluguerAcumulado = useMemo(
    () => recursos
      .filter((r) => r.tipoPropriedade === "ALUGADO")
      .reduce((s, r) => s + calcularCustoRecursoLocal(r), 0),
    [recursos]
  );

  async function handleAddMaterial(e) {
    e.preventDefault();
    if (!formMaterial.nomeItem.trim()) return;

    // Caso especial: o material não existe (ou não há stock) e a empresa
    // vai COMPRÁ-LO agora para este evento. Fica registado permanentemente
    // no catálogo (para reutilizar noutros eventos sem comprar de novo) e
    // o valor gasto entra no histórico de compras (visível no BI).
    if (formMaterial.tipoPropriedade === "COMPRAR") {
      if (!formMaterial.valorCompra || Number(formMaterial.valorCompra) < 0) return;
      try {
        await api.comprarMaterialEvento(evento.id, {
          nomeItem: formMaterial.nomeItem,
          categoria: formMaterial.categoria,
          quantidade: Number(formMaterial.quantidadeNecessaria) || 1,
          valorCompra: Number(formMaterial.valorCompra),
          fornecedor: formMaterial.fornecedor || null,
        });
        setFormMaterial({
          nomeItem: "", categoria: "Geral", tipoPropriedade: "PROPRIO",
          orcamentoUnitario: "", unidadeCobranca: "UNIDADE",
          tempoAluguerHoras: "", tempoAluguerDias: "", quantidadeNecessaria: 1,
          dataEntregaPrevista: "", valorCompra: "", fornecedor: "",
        });
        await carregar();
        onRefresh?.();
        notifyDataChanged();
      } catch (err) {
        alertarErroApi(err);
      }
      return;
    }

    try {
      await api.adicionarRecursosEvento(evento.id, {
        ...formMaterial,
        orcamentoUnitario: formMaterial.tipoPropriedade === "ALUGADO" ? Number(formMaterial.orcamentoUnitario) : 0,
        custoAluguer: formMaterial.tipoPropriedade === "ALUGADO" ? Number(formMaterial.orcamentoUnitario) : 0,
        tempoAluguerHoras: formMaterial.tipoPropriedade === "ALUGADO" && formMaterial.unidadeCobranca === "HORA"
          ? Number(formMaterial.tempoAluguerHoras) || null
          : formMaterial.tempoAluguerHoras ? Number(formMaterial.tempoAluguerHoras) : null,
        tempoAluguerDias: formMaterial.tipoPropriedade === "ALUGADO" && formMaterial.unidadeCobranca === "DIA"
          ? Number(formMaterial.tempoAluguerDias) || 1
          : null,
        quantidadeNecessaria: Number(formMaterial.quantidadeNecessaria) || 1,
        dataEntregaPrevista: formMaterial.dataEntregaPrevista
          ? new Date(formMaterial.dataEntregaPrevista).toISOString()
          : null,
      });
      setFormMaterial({
        nomeItem: "", categoria: "Geral", tipoPropriedade: "PROPRIO",
        orcamentoUnitario: "", unidadeCobranca: "UNIDADE",
        tempoAluguerHoras: "", tempoAluguerDias: "", quantidadeNecessaria: 1, dataEntregaPrevista: "",
        valorCompra: "", fornecedor: "",
      });
      await carregar();
      onRefresh?.();
      notifyDataChanged();
    } catch (err) {
      alertarErroApi(err);
    }
  }

  async function handleConfirmarRecebimento(item) {
    try {
      await api.confirmarRecebimentoRecurso(item.id, {
        confirmadoRecebimento: true,
        quantidadeEntregue: item.quantidadeNecessaria,
        tempoAluguerHoras: item.tempoAluguerHoras,
      });
      await carregar();
      onRefresh?.();
      notifyDataChanged();
    } catch (err) {
      alertarErroApi(err);
    }
  }

  async function handleAddIntegrante(e) {
    e.preventDefault();
    if (!formIntegrante.integranteId) return;
    try {
      await api.associarIntegranteEvento(evento.id, {
        ...formIntegrante,
        integranteId: Number(formIntegrante.integranteId),
        valorUnitario: Number(formIntegrante.valorUnitario) || 0,
        tempoHoras: formIntegrante.tempoHoras ? Number(formIntegrante.tempoHoras) : null,
        tempoDias: formIntegrante.tempoDias ? Number(formIntegrante.tempoDias) : null,
        comitivaId: formIntegrante.comitivaId ? Number(formIntegrante.comitivaId) : null,
      });
      setFormIntegrante({
        integranteId: "", funcaoNoEvento: "", tipoContrato: "TEMPORARIO",
        modalidadeRemuneracao: "CACHEFIXO", valorUnitario: "", tempoHoras: "", tempoDias: "",
        comitivaId: "", descricaoTrabalho: "",
      });
      await carregar();
      onRefresh?.();
      notifyDataChanged();
    } catch (err) {
      alertarErroApi(err);
    }
  }

  async function handleCriarIntegrante(e) {
    e.preventDefault();
    if (!novoIntegrante.nome.trim()) return;
    try {
      const criado = await api.criarIntegrante(novoIntegrante);
      setIntegrantes((prev) => [...prev, criado]);
      setFormIntegrante((f) => ({ ...f, integranteId: String(criado.id) }));
      setNovoIntegrante({ nome: "", tipoIntegrante: "STAKEHOLDER", nacionalidade: "", contacto: "" });
      notifyDataChanged();
    } catch (err) {
      alertarErroApi(err);
    }
  }

  async function handleAddMotorista(e) {
    e.preventDefault();
    if (!formMotorista.motoristaId) return;
    try {
      await api.alocarMotoristaEvento(evento.id, {
        ...formMotorista,
        motoristaId: Number(formMotorista.motoristaId),
        horaRecolha: formMotorista.horaRecolha
          ? new Date(formMotorista.horaRecolha).toISOString()
          : null,
      });
      setFormMotorista({
        motoristaId: "", marca: "", modelo: "", cor: "", matricula: "",
        horaRecolha: "", localRecolha: "", observacoes: "",
      });
      await carregar();
      onRefresh?.();
      notifyDataChanged();
    } catch (err) {
      alertarErroApi(err);
    }
  }

  async function handleExportCronograma(tipo) {
    try {
      if (tipo === "excel") {
        await api.downloadFile(api.getExportCronogramaExcelUrl(evento.id), `cronograma-${evento.id}.xlsx`);
      } else {
        await api.downloadFile(api.getExportCronogramaPdfUrl(evento.id), `cronograma-${evento.id}.pdf`);
      }
    } catch (err) {
      alertarErroApi(err);
    }
  }

  async function handleExport(tipo) {
    try {
      if (tipo === "excel") {
        await api.downloadFile(api.getExportEventoExcelUrl(evento.id), `evento-${evento.id}.xlsx`);
      } else {
        await api.downloadFile(api.getExportEventoPdfUrl(evento.id), `evento-${evento.id}.pdf`);
      }
    } catch (err) {
      alertarErroApi(err);
    }
  }

  async function handleGerarCronograma() {
    try {
      const data = await api.getCronogramaEvento(evento.id);
      setCronograma(data);
      setMostrarCronograma(true);
    } catch (err) {
      alertarErroApi(err);
    }
  }

  function preencherViaturaDoMotorista(motoristaId) {
    const m = motoristas.find((x) => x.id === Number(motoristaId));
    if (!m) {
      setFormMotorista((f) => ({ ...f, motoristaId }));
      return;
    }
    setFormMotorista((f) => ({
      ...f,
      motoristaId,
      marca: m.marcaPadrao || "",
      modelo: m.modeloPadrao || "",
      cor: m.corPadrao || "",
      matricula: m.veiculoPadrao || m.veiculo?.split("—").pop()?.trim() || "",
    }));
  }

  function alertarErroApi(err) {
    if (err.code === "alocacao_dupla" || err.status === 409) {
      const lista = (err.conflitos || []).map((c) => c.descricao || c.nome).join("\n");
      alert(`Conflito de alocação dupla (intervalo mínimo 4h):\n${lista || err.message}`);
    } else {
      alert(err.message);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-4" onClick={onClose}>
      <div
        className="bg-base-850 border border-base-700 rounded-xl w-full max-w-4xl max-h-[92vh] flex flex-col rise-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between px-5 py-4 border-b border-base-700 shrink-0">
          <div>
            <h3 className="font-display text-base font-semibold text-ink-100">Gestão do Evento</h3>
            <p className="text-xs text-ink-500 mt-0.5">{evento.nome}</p>
          </div>
          <div className="flex items-center gap-2 flex-wrap justify-end">
            <button
              type="button"
              onClick={() => handleExport("excel")}
              className="hidden sm:flex items-center gap-1.5 text-xs font-medium bg-base-700 text-ink-300 hover:text-ink-100 px-3 py-1.5 rounded-lg border border-base-600"
            >
              <FileSpreadsheet size={14} /> Excel
            </button>
            <button
              type="button"
              onClick={() => handleExport("pdf")}
              className="hidden sm:flex items-center gap-1.5 text-xs font-medium bg-base-700 text-ink-300 hover:text-ink-100 px-3 py-1.5 rounded-lg border border-base-600"
            >
              <FileText size={14} /> PDF
            </button>
            <button
              type="button"
              onClick={handleGerarCronograma}
              className="hidden sm:flex items-center gap-1.5 text-xs font-medium bg-gold-500/15 text-gold-400 hover:bg-gold-500/25 px-3 py-1.5 rounded-lg border border-gold-500/30"
            >
              <CalendarClock size={14} /> Cronograma
            </button>
            <button onClick={onClose} className="text-ink-500 hover:text-ink-100 p-1">
              <X size={20} />
            </button>
          </div>
        </div>

        {financeiro && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 px-5 py-3 border-b border-base-700 bg-base-900/50 shrink-0">
            <MiniKpi label="Orçamento" value={formatarMZN(financeiro.orcamento)} />
            <MiniKpi label="Gasto calculado" value={formatarMZN(financeiro.custoRealCalculado)} />
            <MiniKpi label="Alugueres" value={formatarMZN(financeiro.custoAlugueres)} accent="amber" />
            <MiniKpi label="Integrantes" value={formatarMZN(financeiro.custoIntegrantes)} accent="blue" />
          </div>
        )}

        <div className="flex border-b border-base-700 px-3 shrink-0 overflow-x-auto">
          {TAB_ITEMS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`flex items-center gap-2 px-4 py-3 text-xs font-medium whitespace-nowrap border-b-2 transition-colors ${
                tab === id ? "border-gold-500 text-gold-400" : "border-transparent text-ink-500 hover:text-ink-300"
              }`}
            >
              <Icon size={14} /> {label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {loading ? (
            <div className="flex items-center justify-center py-16 text-ink-500 gap-2">
              <Loader2 size={18} className="animate-spin" /> A carregar...
            </div>
          ) : (
            <>
              {tab === "materiais" && (
                <div className="space-y-5">
                  <form onSubmit={handleAddMaterial} className="bg-base-800 border border-base-700 rounded-lg p-4 space-y-3">
                    <p className="text-sm font-medium text-ink-100">Adicionar material / ferramenta / recurso</p>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <input
                        required
                        placeholder="Ex: Mesa, garrafas de água, câmaras..."
                        value={formMaterial.nomeItem}
                        onChange={(e) => setFormMaterial((f) => ({ ...f, nomeItem: e.target.value }))}
                        className="sm:col-span-2 bg-base-900 border border-base-600 rounded-lg px-3 py-2 text-sm text-ink-100 outline-none focus:border-gold-500"
                        list="catalogo-recursos"
                      />
                      <datalist id="catalogo-recursos">
                        {catalogo.map((c) => (
                          <option key={c.id} value={c.nomeItem} />
                        ))}
                      </datalist>
                      <input
                        placeholder="Categoria"
                        value={formMaterial.categoria}
                        onChange={(e) => setFormMaterial((f) => ({ ...f, categoria: e.target.value }))}
                        className="bg-base-900 border border-base-600 rounded-lg px-3 py-2 text-sm text-ink-100 outline-none focus:border-gold-500"
                      />
                      <input
                        type="number"
                        min={1}
                        placeholder="Quantidade"
                        value={formMaterial.quantidadeNecessaria}
                        onChange={(e) => setFormMaterial((f) => ({ ...f, quantidadeNecessaria: e.target.value }))}
                        className="bg-base-900 border border-base-600 rounded-lg px-3 py-2 text-sm text-ink-100 outline-none focus:border-gold-500"
                      />
                      <select
                        value={formMaterial.tipoPropriedade}
                        onChange={(e) => setFormMaterial((f) => ({ ...f, tipoPropriedade: e.target.value }))}
                        className="bg-base-900 border border-base-600 rounded-lg px-3 py-2 text-sm text-ink-100 outline-none focus:border-gold-500"
                      >
                        <option value="PROPRIO">Próprio (empresa)</option>
                        <option value="ALUGADO">Alugado</option>
                        <option value="COMPRAR">🛒 Não existe — comprar agora</option>
                      </select>
                      {formMaterial.tipoPropriedade === "COMPRAR" && (
                        <>
                          <input
                            type="number"
                            min={0}
                            step="0.01"
                            required
                            placeholder="Valor total da compra (MZN)"
                            value={formMaterial.valorCompra}
                            onChange={(e) => setFormMaterial((f) => ({ ...f, valorCompra: e.target.value }))}
                            className="bg-base-900 border border-base-600 rounded-lg px-3 py-2 text-sm text-ink-100 outline-none focus:border-gold-500"
                          />
                          <input
                            placeholder="Fornecedor (opcional)"
                            value={formMaterial.fornecedor}
                            onChange={(e) => setFormMaterial((f) => ({ ...f, fornecedor: e.target.value }))}
                            className="bg-base-900 border border-base-600 rounded-lg px-3 py-2 text-sm text-ink-100 outline-none focus:border-gold-500"
                          />
                          <p className="sm:col-span-2 text-[11px] text-signal-amber leading-relaxed">
                            🛒 Este material vai ficar registado permanentemente no catálogo (com o stock reforçado) e
                            poderá ser reutilizado em qualquer evento futuro sem nova compra. O valor gasto fica no
                            histórico de compras (consultável no BI de Infraestrutura).
                          </p>
                        </>
                      )}
                      {formMaterial.tipoPropriedade === "ALUGADO" && (
                        <>
                          <select
                            value={formMaterial.unidadeCobranca}
                            onChange={(e) => setFormMaterial((f) => ({ ...f, unidadeCobranca: e.target.value }))}
                            className="bg-base-900 border border-base-600 rounded-lg px-3 py-2 text-sm text-ink-100 outline-none focus:border-gold-500"
                          >
                            {UNIDADES.map((u) => (
                              <option key={u} value={u}>Cobrança por {u.toLowerCase()}</option>
                            ))}
                          </select>
                          <input
                            type="number"
                            min={0}
                            required
                            placeholder="Orçamento unitário (MZN)"
                            value={formMaterial.orcamentoUnitario}
                            onChange={(e) => setFormMaterial((f) => ({ ...f, orcamentoUnitario: e.target.value }))}
                            className="bg-base-900 border border-base-600 rounded-lg px-3 py-2 text-sm text-ink-100 outline-none focus:border-gold-500"
                          />
                          {formMaterial.unidadeCobranca === "HORA" && (
                            <input
                              type="number"
                              min={1}
                              required
                              placeholder="Tempo aluguer (horas)"
                              value={formMaterial.tempoAluguerHoras}
                              onChange={(e) => setFormMaterial((f) => ({ ...f, tempoAluguerHoras: e.target.value }))}
                              className="bg-base-900 border border-base-600 rounded-lg px-3 py-2 text-sm text-ink-100 outline-none focus:border-gold-500"
                            />
                          )}
                          {formMaterial.unidadeCobranca === "DIA" && (
                            <input
                              type="number"
                              min={1}
                              required
                              placeholder="Tempo aluguer (dias)"
                              value={formMaterial.tempoAluguerDias}
                              onChange={(e) => setFormMaterial((f) => ({ ...f, tempoAluguerDias: e.target.value }))}
                              className="bg-base-900 border border-base-600 rounded-lg px-3 py-2 text-sm text-ink-100 outline-none focus:border-gold-500"
                            />
                          )}
                        </>
                      )}
                      <input
                        type="datetime-local"
                        value={formMaterial.dataEntregaPrevista}
                        onChange={(e) => setFormMaterial((f) => ({ ...f, dataEntregaPrevista: e.target.value }))}
                        className="sm:col-span-2 bg-base-900 border border-base-600 rounded-lg px-3 py-2 text-sm text-ink-100 outline-none focus:border-gold-500"
                      />
                    </div>
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <p className="text-xs text-gold-400 font-mono">
                        Total acumulado em alugueres: {formatarMZN(totalAluguerAcumulado)}
                      </p>
                      <button type="submit" className="flex items-center gap-1.5 bg-gold-500 hover:bg-gold-400 text-base-950 text-sm font-medium px-4 py-2 rounded-lg">
                        <Plus size={14} /> {formMaterial.tipoPropriedade === "COMPRAR" ? "Registar Compra" : "Adicionar"}
                      </button>
                    </div>
                  </form>

                  <ListaRecursos recursos={recursos} onConfirmar={handleConfirmarRecebimento} />
                </div>
              )}

              {tab === "integrantes" && (
                <div className="space-y-5">
                  <form onSubmit={handleCriarIntegrante} className="bg-base-800 border border-base-700 rounded-lg p-4 space-y-3">
                    <p className="text-sm font-medium text-ink-100 flex items-center gap-2">
                      <Plus size={14} className="text-gold-400" /> Cadastro rápido de integrante
                    </p>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <input
                        placeholder="Nome completo"
                        value={novoIntegrante.nome}
                        onChange={(e) => setNovoIntegrante((f) => ({ ...f, nome: e.target.value }))}
                        className="bg-base-900 border border-base-600 rounded-lg px-3 py-2 text-sm text-ink-100 outline-none focus:border-gold-500"
                      />
                      <select
                        value={novoIntegrante.tipoIntegrante}
                        onChange={(e) => setNovoIntegrante((f) => ({ ...f, tipoIntegrante: e.target.value }))}
                        className="bg-base-900 border border-base-600 rounded-lg px-3 py-2 text-sm text-ink-100 outline-none focus:border-gold-500"
                      >
                        {TIPOS_INTEGRANTE.map((t) => (
                          <option key={t} value={t}>{t.charAt(0) + t.slice(1).toLowerCase()}</option>
                        ))}
                      </select>
                      <input
                        placeholder="Nacionalidade"
                        value={novoIntegrante.nacionalidade}
                        onChange={(e) => setNovoIntegrante((f) => ({ ...f, nacionalidade: e.target.value }))}
                        className="bg-base-900 border border-base-600 rounded-lg px-3 py-2 text-sm text-ink-100 outline-none focus:border-gold-500"
                      />
                      <input
                        placeholder="Contacto"
                        value={novoIntegrante.contacto}
                        onChange={(e) => setNovoIntegrante((f) => ({ ...f, contacto: e.target.value }))}
                        className="bg-base-900 border border-base-600 rounded-lg px-3 py-2 text-sm text-ink-100 outline-none focus:border-gold-500"
                      />
                    </div>
                    <button type="submit" className="flex items-center gap-1.5 bg-gold-500 hover:bg-gold-400 text-base-950 text-sm font-medium px-4 py-2 rounded-lg">
                      <Plus size={14} /> Criar integrante no cadastro
                    </button>
                  </form>

                  <form onSubmit={handleAddIntegrante} className="bg-base-800 border border-base-700 rounded-lg p-4 space-y-3">
                    <p className="text-sm font-medium text-ink-100">Associar integrante a este evento</p>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <select
                        required
                        value={formIntegrante.integranteId}
                        onChange={(e) => setFormIntegrante((f) => ({ ...f, integranteId: e.target.value }))}
                        className="sm:col-span-2 bg-base-900 border border-base-600 rounded-lg px-3 py-2 text-sm text-ink-100 outline-none focus:border-gold-500"
                      >
                        <option value="">Selecionar integrante...</option>
                        {integrantes.map((i) => (
                          <option key={i.id} value={i.id}>{i.nome} ({i.tipoIntegrante})</option>
                        ))}
                      </select>
                      <input
                        placeholder="Função no evento"
                        value={formIntegrante.funcaoNoEvento}
                        onChange={(e) => setFormIntegrante((f) => ({ ...f, funcaoNoEvento: e.target.value }))}
                        className="bg-base-900 border border-base-600 rounded-lg px-3 py-2 text-sm text-ink-100 outline-none focus:border-gold-500"
                      />
                      <select
                        value={formIntegrante.tipoContrato}
                        onChange={(e) => setFormIntegrante((f) => ({ ...f, tipoContrato: e.target.value }))}
                        className="bg-base-900 border border-base-600 rounded-lg px-3 py-2 text-sm text-ink-100 outline-none focus:border-gold-500"
                      >
                        <option value="FUNCIONARIO">Funcionário (sem cachet)</option>
                        <option value="TEMPORARIO">Temporário / Cachet</option>
                      </select>
                      {formIntegrante.tipoContrato === "TEMPORARIO" && (
                        <>
                          <select
                            value={formIntegrante.modalidadeRemuneracao}
                            onChange={(e) => setFormIntegrante((f) => ({ ...f, modalidadeRemuneracao: e.target.value }))}
                            className="bg-base-900 border border-base-600 rounded-lg px-3 py-2 text-sm text-ink-100 outline-none focus:border-gold-500"
                          >
                            {MODALIDADES.map((m) => (
                              <option key={m} value={m}>{m}</option>
                            ))}
                          </select>
                          <input
                            type="number"
                            min={0}
                            placeholder="Valor unitário (MZN)"
                            value={formIntegrante.valorUnitario}
                            onChange={(e) => setFormIntegrante((f) => ({ ...f, valorUnitario: e.target.value }))}
                            className="bg-base-900 border border-base-600 rounded-lg px-3 py-2 text-sm text-ink-100 outline-none focus:border-gold-500"
                          />
                          {(formIntegrante.modalidadeRemuneracao === "HORA" || formIntegrante.modalidadeRemuneracao === "ALUGADO") && (
                            <input
                              type="number"
                              min={1}
                              placeholder="Horas contratadas"
                              value={formIntegrante.tempoHoras}
                              onChange={(e) => setFormIntegrante((f) => ({ ...f, tempoHoras: e.target.value }))}
                              className="bg-base-900 border border-base-600 rounded-lg px-3 py-2 text-sm text-ink-100 outline-none focus:border-gold-500"
                            />
                          )}
                          {(formIntegrante.modalidadeRemuneracao === "DIA" || formIntegrante.modalidadeRemuneracao === "ALUGADO") && (
                            <input
                              type="number"
                              min={1}
                              placeholder="Dias contratados"
                              value={formIntegrante.tempoDias}
                              onChange={(e) => setFormIntegrante((f) => ({ ...f, tempoDias: e.target.value }))}
                              className="bg-base-900 border border-base-600 rounded-lg px-3 py-2 text-sm text-ink-100 outline-none focus:border-gold-500"
                            />
                          )}
                        </>
                      )}
                      <input
                        placeholder="Descrição do trabalho"
                        value={formIntegrante.descricaoTrabalho}
                        onChange={(e) => setFormIntegrante((f) => ({ ...f, descricaoTrabalho: e.target.value }))}
                        className="sm:col-span-2 bg-base-900 border border-base-600 rounded-lg px-3 py-2 text-sm text-ink-100 outline-none focus:border-gold-500"
                      />
                      <div className="sm:col-span-2">
                        <label className="text-xs text-ink-500 flex items-center gap-1 mb-1">
                          <Link2 size={11} /> Vincular comitiva (viagem / vistos / voos)
                        </label>
                        <select
                          value={formIntegrante.comitivaId}
                          onChange={(e) => setFormIntegrante((f) => ({ ...f, comitivaId: e.target.value }))}
                          className="w-full bg-base-900 border border-base-600 rounded-lg px-3 py-2 text-sm text-ink-100 outline-none focus:border-gold-500"
                        >
                          <option value="">Sem comitiva (local / sem viagem)</option>
                          {comitivas.map((c) => (
                            <option key={c.id} value={c.id}>{c.nome} — {c.origem}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <button type="submit" className="flex items-center gap-1.5 bg-gold-500 hover:bg-gold-400 text-base-950 text-sm font-medium px-4 py-2 rounded-lg">
                      <Plus size={14} /> Associar
                    </button>
                  </form>

                  <div className="space-y-2">
                    {integrantesEvento.map((ei) => (
                      <div key={ei.id} className="bg-base-800 border border-base-700 rounded-lg p-3.5 flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="text-sm font-medium text-ink-100">{ei.integrante?.nome}</p>
                          <p className="text-xs text-ink-500">{ei.funcaoNoEvento} · {ei.tipoContrato}{ei.modalidadeRemuneracao ? ` · ${ei.modalidadeRemuneracao}` : ""}</p>
                          {(ei.valorAReceber > 0 || ei.valorUnitario > 0) && (
                            <p className="text-xs text-gold-400 mt-1 tabular">
                              {formatarMZN(calcularCustoIntegranteLocal(ei))}
                              {ei.tempoHoras ? ` · ${ei.tempoHoras}h` : ei.tempoDias ? ` · ${ei.tempoDias} dias` : ""}
                            </p>
                          )}
                          {ei.comitiva && (
                            <p className="text-[11px] text-signal-blue mt-1">Comitiva: {ei.comitiva.nome}</p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            await api.removerIntegranteEvento(evento.id, ei.id);
                            await carregar();
                            onRefresh?.();
                          }}
                          className="text-ink-500 hover:text-signal-red p-1"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                    {integrantesEvento.length === 0 && (
                      <p className="text-sm text-ink-500 text-center py-4">Nenhum integrante associado.</p>
                    )}
                  </div>
                </div>
              )}

              {tab === "motoristas" && (
                <div className="space-y-5">
                  <form onSubmit={handleAddMotorista} className="bg-base-800 border border-base-700 rounded-lg p-4 space-y-3">
                    <p className="text-sm font-medium text-ink-100">Alocar motorista e viatura ao evento</p>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <select
                        required
                        value={formMotorista.motoristaId}
                        onChange={(e) => preencherViaturaDoMotorista(e.target.value)}
                        className="sm:col-span-2 bg-base-900 border border-base-600 rounded-lg px-3 py-2 text-sm text-ink-100 outline-none focus:border-gold-500"
                      >
                        <option value="">Selecionar motorista...</option>
                        {motoristas.map((m) => (
                          <option key={m.id} value={m.id}>{m.nome} — {m.contacto}</option>
                        ))}
                      </select>
                      <input placeholder="Marca" value={formMotorista.marca} onChange={(e) => setFormMotorista((f) => ({ ...f, marca: e.target.value }))} className="bg-base-900 border border-base-600 rounded-lg px-3 py-2 text-sm text-ink-100 outline-none focus:border-gold-500" />
                      <input placeholder="Modelo" value={formMotorista.modelo} onChange={(e) => setFormMotorista((f) => ({ ...f, modelo: e.target.value }))} className="bg-base-900 border border-base-600 rounded-lg px-3 py-2 text-sm text-ink-100 outline-none focus:border-gold-500" />
                      <input placeholder="Cor" value={formMotorista.cor} onChange={(e) => setFormMotorista((f) => ({ ...f, cor: e.target.value }))} className="bg-base-900 border border-base-600 rounded-lg px-3 py-2 text-sm text-ink-100 outline-none focus:border-gold-500" />
                      <input placeholder="Matrícula" value={formMotorista.matricula} onChange={(e) => setFormMotorista((f) => ({ ...f, matricula: e.target.value }))} className="bg-base-900 border border-base-600 rounded-lg px-3 py-2 text-sm text-ink-100 outline-none focus:border-gold-500" />
                      <input type="datetime-local" value={formMotorista.horaRecolha} onChange={(e) => setFormMotorista((f) => ({ ...f, horaRecolha: e.target.value }))} className="bg-base-900 border border-base-600 rounded-lg px-3 py-2 text-sm text-ink-100 outline-none focus:border-gold-500" />
                      <input placeholder="Local de recolha" value={formMotorista.localRecolha} onChange={(e) => setFormMotorista((f) => ({ ...f, localRecolha: e.target.value }))} className="bg-base-900 border border-base-600 rounded-lg px-3 py-2 text-sm text-ink-100 outline-none focus:border-gold-500" />
                      <input placeholder="Observações" value={formMotorista.observacoes} onChange={(e) => setFormMotorista((f) => ({ ...f, observacoes: e.target.value }))} className="sm:col-span-2 bg-base-900 border border-base-600 rounded-lg px-3 py-2 text-sm text-ink-100 outline-none focus:border-gold-500" />
                    </div>
                    <button type="submit" className="flex items-center gap-1.5 bg-gold-500 hover:bg-gold-400 text-base-950 text-sm font-medium px-4 py-2 rounded-lg">
                      <Plus size={14} /> Alocar
                    </button>
                  </form>

                  <div className="space-y-2">
                    {motoristasEvento.map((me) => (
                      <div key={me.id} className="bg-base-800 border border-base-700 rounded-lg p-3.5">
                        <div className="flex justify-between gap-2">
                          <p className="text-sm font-medium text-ink-100">{me.motorista?.nome}</p>
                          <button
                            type="button"
                            onClick={async () => {
                              await api.removerMotoristaEvento(evento.id, me.id);
                              await carregar();
                              onRefresh?.();
                            }}
                            className="text-ink-500 hover:text-signal-red"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                        <p className="text-xs text-ink-300 mt-1">
                          {me.marca} {me.modelo} · {me.cor} · {me.matricula}
                        </p>
                        <p className="text-[11px] text-ink-500 mt-1 flex items-center gap-1">
                          <Clock size={11} /> {formatarDataHora(me.horaRecolha)} · {me.localRecolha}
                        </p>
                      </div>
                    ))}
                    {motoristasEvento.length === 0 && (
                      <p className="text-sm text-ink-500 text-center py-4">Nenhum motorista alocado.</p>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {mostrarCronograma && cronograma && (
          <div className="border-t border-base-700 p-5 max-h-[40vh] overflow-y-auto bg-base-900/80">
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-sm font-semibold text-ink-100">Cronograma — {cronograma.evento.nome}</h4>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => handleExportCronograma("excel")} className="flex items-center gap-1 text-xs text-ink-300 hover:text-ink-100 bg-base-800 px-2 py-1 rounded-md border border-base-600">
                  <FileSpreadsheet size={12} /> Excel
                </button>
                <button type="button" onClick={() => handleExportCronograma("pdf")} className="flex items-center gap-1 text-xs text-ink-300 hover:text-ink-100 bg-base-800 px-2 py-1 rounded-md border border-base-600">
                  <FileText size={12} /> PDF
                </button>
                <button type="button" onClick={() => setMostrarCronograma(false)} className="text-xs text-ink-500 hover:text-ink-300">Fechar</button>
              </div>
            </div>
            <div className="space-y-2">
              {cronograma.cronograma.map((item, idx) => (
                <div key={idx} className="flex gap-3 text-xs">
                  <span className="font-mono text-ink-500 shrink-0 w-[110px]">{formatarDataHora(item.timestamp)}</span>
                  <span className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${item.confirmado ? "bg-signal-green" : "bg-signal-amber"}`} />
                  <div>
                    <p className="text-ink-100 font-medium">{item.titulo}</p>
                    <p className="text-ink-500">{item.detalhe}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function MiniKpi({ label, value, accent }) {
  const color = accent === "amber" ? "text-signal-amber" : accent === "blue" ? "text-signal-blue" : "text-ink-100";
  return (
    <div className="bg-base-800 rounded-lg px-3 py-2 border border-base-700">
      <p className="text-[10px] text-ink-500">{label}</p>
      <p className={`text-sm font-semibold tabular ${color}`}>{value}</p>
    </div>
  );
}

function ListaRecursos({ recursos, onConfirmar }) {
  if (recursos.length === 0) {
    return <p className="text-sm text-ink-500 text-center py-4">Nenhum material alocado a este evento.</p>;
  }

  return (
    <div className="space-y-2">
      {recursos.map((r) => (
        <div key={r.id} className="bg-base-800 border border-base-700 rounded-lg px-3.5 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm text-ink-100">{r.nomeItem}</p>
            <p className="text-[11px] text-ink-500">
              {r.categoria} · {r.tipoPropriedade === "ALUGADO"
                ? `Alugado — ${formatarMZN(calcularCustoRecursoLocal(r))} (${descreverQuantidade(r)})`
                : r.origemAquisicao === "compra"
                  ? `🛒 Comprado para este evento — ${formatarMZN(r.custoAquisicao)} (${descreverQuantidade(r)})`
                  : `Próprio · ${descreverQuantidade(r)}`}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <ChecklistStatusPill estado={r.statusSemaforo} />
            {!r.confirmadoRecebimento && (
              <button
                type="button"
                onClick={() => onConfirmar(r)}
                className="flex items-center gap-1 text-[11px] font-medium bg-signal-green/15 text-signal-green hover:bg-signal-green/25 px-2 py-1 rounded-md"
              >
                <Check size={12} /> Confirmar recebimento
              </button>
            )}
            {r.confirmadoRecebimento && (
              <span className="text-[11px] text-signal-green flex items-center gap-1">
                <Check size={12} /> Recebido
              </span>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
