import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { api } from "../lib/api";
import { tryApi } from "../lib/apiHelper";

const AppDataContext = createContext({
  stats: null,
  notificacoes: [],
  refreshStats: () => {},
  refreshNotificacoes: () => {},
  notifyDataChanged: () => {},
});

export function AppDataProvider({ children }) {
  const [stats, setStats] = useState(null);
  const [notificacoes, setNotificacoes] = useState([]);
  const tickRef = useRef(0);

  const refreshStats = useCallback(async () => {
    const data = await tryApi(() => api.getEstatisticasVisaoGeral(), () => null);
    if (data) setStats(data);
  }, []);

  const refreshNotificacoes = useCallback(async () => {
    const data = await tryApi(() => api.getNotificacoes(), () => ({ notificacoes: [] }));
    setNotificacoes(data?.notificacoes || []);
  }, []);

  const notifyDataChanged = useCallback(() => {
    tickRef.current += 1;
    refreshStats();
    refreshNotificacoes();
  }, [refreshStats, refreshNotificacoes]);

  useEffect(() => {
    refreshStats();
    refreshNotificacoes();
    const id = setInterval(() => {
      refreshStats();
      refreshNotificacoes();
    }, 15000);
    return () => clearInterval(id);
  }, [refreshStats, refreshNotificacoes]);

  return (
    <AppDataContext.Provider value={{ stats, notificacoes, refreshStats, refreshNotificacoes, notifyDataChanged }}>
      {children}
    </AppDataContext.Provider>
  );
}

export function useAppData() {
  return useContext(AppDataContext);
}
