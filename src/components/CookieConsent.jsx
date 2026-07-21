import { useEffect, useState } from "react";
import { Cookie, X } from "lucide-react";
import { api } from "../lib/api";

const CHAVE_LOCAL = "sgbile_consentimento_cookies";

/**
 * Banner de consentimento de cookies — Lei nº 3/2017 (Transações
 * Eletrónicas) + nova Lei de Proteção de Dados Pessoais (Moçambique,
 * proposta aprovada em Conselho de Ministros, março de 2026), alinhada ao
 * espírito do RGPD: consentimento livre, prévio e informado antes de
 * carregar cookies não essenciais.
 *
 * Cookies essenciais (sessão/autenticação) são sempre ativos — são
 * estritamente necessários para o funcionamento do login e não exigem
 * consentimento prévio (apenas informação, dada aqui e na página de
 * Política de Cookies).
 */
export default function CookieConsent() {
  const [visivel, setVisivel] = useState(false);
  const [personalizar, setPersonalizar] = useState(false);
  const [categorias, setCategorias] = useState({ essenciais: true, analitica: false, marketing: false });

  useEffect(() => {
    const guardado = localStorage.getItem(CHAVE_LOCAL);
    if (!guardado) setVisivel(true);
  }, []);

  async function guardar(escolha) {
    localStorage.setItem(CHAVE_LOCAL, JSON.stringify({ ...escolha, quando: new Date().toISOString() }));
    setVisivel(false);
    // Tenta registar no backend para efeitos de prova de conformidade
    // (auditoria); falha silenciosamente se o utilizador ainda não tiver
    // sessão iniciada — o consentimento local já foi guardado de qualquer forma.
    try {
      await api.registarConsentimento(escolha);
    } catch {
      /* sem sessão ainda — consentimento fica só local, tudo bem */
    }
  }

  if (!visivel) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-[200] p-4 flex justify-center">
      <div className="w-full max-w-2xl card-surface p-5 rise-in border border-base-700 shadow-2xl">
        <div className="flex items-start gap-3">
          <Cookie size={20} className="text-signal-amber shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="text-sm font-semibold text-ink-100 mb-1">Este site usa cookies</p>
            <p className="text-xs text-ink-500 leading-relaxed">
              Usamos cookies estritamente técnicos para manter a tua sessão ativa e, com o teu consentimento,
              cookies analíticos para entender o uso da plataforma. Consulta a nossa{" "}
              <a href="#/cookies" className="underline hover:text-ink-300">Política de Cookies</a>.
            </p>

            {personalizar && (
              <div className="mt-3 space-y-2 border-t border-base-700 pt-3">
                <label className="flex items-center justify-between text-xs text-ink-300">
                  <span>Essenciais (sessão/autenticação) — sempre ativos</span>
                  <input type="checkbox" checked disabled className="accent-signal-green" />
                </label>
                <label className="flex items-center justify-between text-xs text-ink-300">
                  <span>Analíticos (uso da plataforma)</span>
                  <input
                    type="checkbox"
                    checked={categorias.analitica}
                    onChange={(e) => setCategorias((c) => ({ ...c, analitica: e.target.checked }))}
                    className="accent-signal-green"
                  />
                </label>
                <label className="flex items-center justify-between text-xs text-ink-300">
                  <span>Marketing</span>
                  <input
                    type="checkbox"
                    checked={categorias.marketing}
                    onChange={(e) => setCategorias((c) => ({ ...c, marketing: e.target.checked }))}
                    className="accent-signal-green"
                  />
                </label>
              </div>
            )}

            <div className="flex flex-wrap gap-2 mt-4">
              <button
                onClick={() => guardar({ essenciais: true, analitica: true, marketing: true })}
                className="rounded-lg bg-signal-green/90 hover:bg-signal-green text-base-950 font-semibold text-xs px-4 py-2 transition"
              >
                Aceitar todos
              </button>
              {personalizar ? (
                <button
                  onClick={() => guardar(categorias)}
                  className="rounded-lg bg-base-700 hover:bg-base-600 text-ink-100 font-semibold text-xs px-4 py-2 transition"
                >
                  Guardar preferências
                </button>
              ) : (
                <button
                  onClick={() => setPersonalizar(true)}
                  className="rounded-lg bg-base-700 hover:bg-base-600 text-ink-100 font-semibold text-xs px-4 py-2 transition"
                >
                  Personalizar
                </button>
              )}
              <button
                onClick={() => guardar({ essenciais: true, analitica: false, marketing: false })}
                className="rounded-lg text-ink-500 hover:text-ink-300 font-medium text-xs px-3 py-2 transition"
              >
                Só essenciais
              </button>
            </div>
          </div>
          <button onClick={() => guardar({ essenciais: true, analitica: false, marketing: false })} className="text-ink-600 hover:text-ink-300 shrink-0">
            <X size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
