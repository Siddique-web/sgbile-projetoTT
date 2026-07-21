import { useState } from "react";
import { LogIn, Loader2, ShieldCheck } from "lucide-react";
import { api } from "../lib/api";

export default function Login({ onAutenticado }) {
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [aCarregar, setACarregar] = useState(false);

  async function submeter(e) {
    e.preventDefault();
    setErro("");
    setACarregar(true);
    try {
      const dados = await api.login(email.trim(), senha);
      onAutenticado(dados.utilizador);
    } catch (err) {
      setErro(err.message || "Não foi possível iniciar sessão.");
    } finally {
      setACarregar(false);
    }
  }

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-base-950 px-4">
      <div className="w-full max-w-sm card-surface p-8 rise-in">
        <div className="flex items-center gap-2 mb-1">
          <ShieldCheck size={20} className="text-signal-green" />
          <h1 className="font-display text-lg font-bold text-ink-100 tracking-tight">SGBILE</h1>
        </div>
        <p className="text-xs text-ink-500 mb-6">
          Sistema de Gestão e Business Intelligence para Logística de Eventos
        </p>

        <form onSubmit={submeter} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-ink-500 mb-1.5">Email</label>
            <input
              type="email"
              required
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nome@empresa.co.mz"
              className="w-full rounded-lg bg-base-800 border border-base-700 px-3 py-2.5 text-sm text-ink-100 placeholder:text-ink-600 focus:outline-none focus:ring-2 focus:ring-signal-green/40"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-500 mb-1.5">Palavra-passe</label>
            <input
              type="password"
              required
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-lg bg-base-800 border border-base-700 px-3 py-2.5 text-sm text-ink-100 placeholder:text-ink-600 focus:outline-none focus:ring-2 focus:ring-signal-green/40"
            />
          </div>

          {erro && (
            <p className="text-xs text-signal-red bg-signal-red/10 border border-signal-red/30 rounded-lg px-3 py-2">
              {erro}
            </p>
          )}

          <button
            type="submit"
            disabled={aCarregar}
            className="w-full flex items-center justify-center gap-2 rounded-lg bg-signal-green/90 hover:bg-signal-green text-base-950 font-semibold text-sm py-2.5 transition disabled:opacity-60"
          >
            {aCarregar ? <Loader2 size={16} className="animate-spin" /> : <LogIn size={16} />}
            Entrar
          </button>
        </form>

        <p className="text-[11px] text-ink-600 mt-6 text-center">
          Acesso restrito. Ao entrar concordas com os{" "}
          <a href="#/termos" className="underline hover:text-ink-300">Termos de Uso</a> e a{" "}
          <a href="#/privacidade" className="underline hover:text-ink-300">Política de Privacidade</a>.
        </p>
      </div>
    </div>
  );
}
