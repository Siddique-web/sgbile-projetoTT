import { Panel, StatusPill } from "../components/ui";
import { riderChecklist } from "../data/mockData";

const categorias = [...new Set(riderChecklist.map((r) => r.categoria))];

export default function Riders() {
  return (
    <div className="space-y-5">
      <p className="text-sm text-ink-500 max-w-2xl">
        Checklist digital do rider técnico — camarim, palco, catering e equipamento — com validação em tempo real pelos fornecedores.
      </p>

      {categorias.map((cat) => {
        const itens = riderChecklist.filter((r) => r.categoria === cat);
        return (
          <Panel key={cat} title={cat}>
            <div className="space-y-2.5">
              {itens.map((it, i) => (
                <div key={i} className="flex items-center justify-between gap-3 bg-base-800 rounded-lg p-3.5 border border-base-700">
                  <div className="min-w-0">
                    <p className="text-sm text-ink-100">{it.item}</p>
                    <p className="text-xs text-ink-500 mt-0.5">Fornecedor: {it.fornecedor}</p>
                  </div>
                  <StatusPill estado={it.estado} pulse={it.estado === "pendente"} />
                </div>
              ))}
            </div>
          </Panel>
        );
      })}
    </div>
  );
}
