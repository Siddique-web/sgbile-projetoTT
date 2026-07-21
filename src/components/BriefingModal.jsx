import { useEffect, useState } from "react";
import { X, Download, MessageCircle, FileWarning } from "lucide-react";
import { gerarBriefingPdfBlob, validarPreCondicoesBriefing } from "../lib/briefingPdf";
import { motoristas as motoristasMock, riderChecklist, tenant } from "../data/mockData";

export default function BriefingModal({ artista, vinda, onClose }) {
  const [blobUrl, setBlobUrl] = useState(null);
  const [forcar, setForcar] = useState(false);

  const { completo, faltam } = validarPreCondicoesBriefing(vinda);
  const motorista = motoristasMock.find((m) => m.id === vinda.motoristaId);

  useEffect(() => {
    if (!completo && !forcar) {
      setBlobUrl(null);
      return;
    }
    const blob = gerarBriefingPdfBlob({ tenant, artista, vinda, motorista, riderItens: riderChecklist });
    const url = URL.createObjectURL(blob);
    setBlobUrl(url);
    return () => URL.revokeObjectURL(url);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [completo, forcar]);

  const nomeFicheiro = `briefing-${artista.nome.toLowerCase().replace(/\s+/g, "-")}.pdf`;

  const mensagemWhatsapp = encodeURIComponent(
    `📋 Plano de Acolhimento — ${artista.nome}\n${tenant.eventoAtivo}\n\nShow: ${vinda.dataShow || "a confirmar"} às ${vinda.horaShow || "—"}\nVoo: ${vinda.vooChegadaNumero || "a confirmar"}\nHotel: ${vinda.hotelNome || "a confirmar"}\n\n(PDF gerado pelo SGBILE — anexa o ficheiro descarregado a esta conversa)`
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <div
        className="bg-base-850 border border-base-700 rounded-xl max-w-md w-full max-h-[88vh] overflow-y-auto rise-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-base-700">
          <div>
            <h3 className="font-display text-sm font-semibold text-ink-100">Plano de Acolhimento Operacional</h3>
            <p className="text-xs text-ink-500 mt-0.5">{artista.nome}</p>
          </div>
          <button onClick={onClose} className="text-ink-500 hover:text-ink-100">
            <X size={18} />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {!completo && !forcar && (
            <div className="bg-signal-red/10 border border-signal-red/30 rounded-lg p-4 flex gap-3">
              <FileWarning size={18} className="text-signal-red shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-signal-red">Dados incompletos para o briefing</p>
                <p className="text-xs text-ink-300 mt-1">
                  Faltam: {faltam.join(", ")}. Recomenda-se completar antes de distribuir em campo.
                </p>
                <button
                  onClick={() => setForcar(true)}
                  className="text-xs text-gold-400 hover:text-gold-500 font-medium mt-2 underline"
                >
                  Gerar mesmo assim (pré-visualização)
                </button>
              </div>
            </div>
          )}

          {blobUrl && (
            <>
              <div className="bg-base-900 border border-base-700 rounded-lg overflow-hidden">
                <iframe src={blobUrl} title="Pré-visualização do briefing" className="w-full h-[420px]" />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <a
                  href={blobUrl}
                  download={nomeFicheiro}
                  className="flex items-center justify-center gap-2 bg-base-800 hover:bg-base-700 text-ink-100 text-sm font-medium py-2.5 rounded-lg border border-base-600 transition-colors"
                >
                  <Download size={15} /> Descarregar PDF
                </a>
                <a
                  href={`https://wa.me/?text=${mensagemWhatsapp}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-center gap-2 bg-signal-green hover:bg-signal-green/90 text-white text-sm font-medium py-2.5 rounded-lg transition-colors"
                >
                  <MessageCircle size={15} /> Partilhar no WhatsApp
                </a>
              </div>
              <p className="text-[11px] text-ink-500 text-center">
                Descarrega o PDF e anexa-o manualmente na conversa do WhatsApp aberta — o link direto de ficheiro requer a integração com a WhatsApp Business API (ver Plano de Projeto, secção 7.2).
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
