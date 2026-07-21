import { useEffect, useState } from "react";
import Sidebar from "./components/Sidebar";
import Topbar from "./components/Topbar";
import CookieConsent from "./components/CookieConsent";
import Login from "./pages/Login";
import { PoliticaCookies, PoliticaPrivacidade, TermosDeUso } from "./pages/Legal";
import VisaoGeral from "./pages/VisaoGeral";
import Calendario from "./pages/Calendario";
import Eventos from "./pages/Eventos";
import Artistas from "./pages/Artistas";
import Comitivas from "./pages/Comitivas";
import Alertas from "./pages/Alertas";
import Semaforo from "./pages/Semaforo";
import Motoristas from "./pages/Motoristas";
import BI from "./pages/BI";
import SuporteFeedback from "./pages/SuporteFeedback";
import Modulos from "./pages/Modulos";
import { authStore } from "./lib/authStore";
import { api } from "./lib/api";

const PAGE_TITLES = {
  "visao-geral": "Visão Geral",
  calendario: "Calendário de Eventos",
  eventos: "Eventos — Motor de Modelos",
  artistas: "Artistas & Histórico de Vindas",
  comitivas: "Comitivas & Participantes",
  semaforo: "Painel Semáforo — Risco de Falha",
  alertas: "Painel de Alertas — Cérebro Preditivo",
  motoristas: "Escala de Motoristas",
  bi: "Business Intelligence",
  suporte: "Suporte & Feedback",
  modulos: "Configurações & Módulos do Tenant",
};

// Páginas legais públicas, acessíveis via #/pagina mesmo sem sessão iniciada
// (não fazem sentido "atrás" do login — o utilizador pode querer ler os
// termos antes de sequer ter conta).
const PAGINAS_LEGAIS = {
  "#/cookies": PoliticaCookies,
  "#/privacidade": PoliticaPrivacidade,
  "#/termos": TermosDeUso,
};

function Rodape() {
  return (
    <footer className="border-t border-base-800 mt-auto py-4 px-6 flex flex-wrap gap-x-5 gap-y-1 text-[11px] text-ink-600">
      <span>© 2026 Investimento Rego Services · SGBILE</span>
      <a href="#/cookies" className="hover:text-ink-300 underline-offset-2 hover:underline">Política de Cookies</a>
      <a href="#/privacidade" className="hover:text-ink-300 underline-offset-2 hover:underline">Política de Privacidade</a>
      <a href="#/termos" className="hover:text-ink-300 underline-offset-2 hover:underline">Termos de Uso</a>
    </footer>
  );
}

export default function App() {
  const [hash, setHash] = useState(window.location.hash);
  const [utilizador, setUtilizador] = useState(authStore.getUtilizador());
  const [page, setPage] = useState("visao-geral");
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onHashChange = () => setHash(window.location.hash);
    const onSessaoExpirada = () => {
      setUtilizador(null);
      window.location.hash = "";
    };
    window.addEventListener("hashchange", onHashChange);
    window.addEventListener("sgbile-sessao-expirada", onSessaoExpirada);
    return () => {
      window.removeEventListener("hashchange", onHashChange);
      window.removeEventListener("sgbile-sessao-expirada", onSessaoExpirada);
    };
  }, []);

  // Páginas legais são sempre acessíveis, autenticado ou não.
  const PaginaLegal = PAGINAS_LEGAIS[hash];
  if (PaginaLegal) {
    return (
      <>
        <PaginaLegal />
        <CookieConsent />
      </>
    );
  }

  if (!utilizador || !authStore.autenticado()) {
    return (
      <>
        <Login onAutenticado={setUtilizador} />
        <CookieConsent />
      </>
    );
  }

  const renderPage = () => {
    switch (page) {
      case "visao-geral":
        return <VisaoGeral onNavigate={setPage} />;
      case "calendario":
        return <Calendario onNavigate={setPage} />;
      case "eventos":
        return <Eventos />;
      case "artistas":
        return <Artistas />;
      case "comitivas":
        return <Comitivas />;
      case "semaforo":
        return <Semaforo onNavigate={setPage} />;
      case "alertas":
        return <Alertas />;
      case "motoristas":
        return <Motoristas />;
      case "bi":
        return <BI />;
      case "suporte":
        return <SuporteFeedback />;
      case "modulos":
        return <Modulos />;
      default:
        return <VisaoGeral onNavigate={setPage} />;
    }
  };

  function terminarSessao() {
    api.logout();
    setUtilizador(null);
  }

  return (
    <div className="flex min-h-screen bg-base-950">
      <Sidebar
        active={page}
        onNavigate={setPage}
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        utilizador={utilizador}
      />
      <div className="flex-1 min-w-0 flex flex-col lg:ml-[260px]">
        <Topbar
          onMenuClick={() => setMenuOpen(true)}
          pageTitle={PAGE_TITLES[page]}
          utilizador={utilizador}
          onLogout={terminarSessao}
        />
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto overflow-y-auto">
          {renderPage()}
        </main>
        <Rodape />
      </div>
      <CookieConsent />
    </div>
  );
}
