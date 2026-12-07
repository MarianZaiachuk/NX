import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { getSpotHoldings, getTradeHistory, getUserState, loginUser, registerUser, sendVerificationCode } from "../lib/api";
import { IS_DEMO_MODE } from "../lib/demoBackend";
import { fetchLiveTickers, MARKET_CATALOG } from "../lib/markets";

const AuthContext = createContext(null);

function resolveInitialToken() {
  const existing = localStorage.getItem("token");
  if (existing) return existing;
  if (IS_DEMO_MODE && localStorage.getItem("nx:demo:logged_out") !== "true") {
    localStorage.setItem("token", "demo-jwt-token");
    return "demo-jwt-token";
  }
  return null;
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(resolveInitialToken);
  const [user, setUser] = useState(null);
  const [holdings, setHoldings] = useState([]);
  const [spotOrders, setSpotOrders] = useState([]);
  const [tradeHistory, setTradeHistory] = useState([]);
  const [markets, setMarkets] = useState(MARKET_CATALOG);
  const [tickerSource, setTickerSource] = useState("offline");
  const [loading, setLoading] = useState(() => Boolean(resolveInitialToken()));

  const logout = useCallback(() => {
    localStorage.removeItem("token");
    if (IS_DEMO_MODE) {
      localStorage.setItem("nx:demo:logged_out", "true");
    }
    setToken(null);
    setUser(null);
    setHoldings([]);
    setSpotOrders([]);
    setTradeHistory([]);
  }, []);

  const refreshPortfolioData = useCallback(async (activeToken = localStorage.getItem("token")) => {
    if (!activeToken) {
      setUser(null);
      setLoading(false);
      return null;
    }
    try {
      const [userData, spotData, historyData] = await Promise.all([
        getUserState(),
        getSpotHoldings().catch(() => ({ holdings: [], orders: [] })),
        getTradeHistory().catch(() => ({ trades: [] })),
      ]);
      setUser(userData);
      setHoldings(spotData?.holdings || []);
      setSpotOrders(spotData?.orders || []);
      setTradeHistory(historyData?.trades || []);
      return userData;
    } catch {
      logout();
      return null;
    } finally {
      setLoading(false);
    }
  }, [logout]);

  useEffect(() => {
    if (token) {
      refreshPortfolioData(token);
    } else {
      setLoading(false);
    }
  }, [token, refreshPortfolioData]);

  useEffect(() => {
    let active = true;
    const syncTickers = async () => {
      const result = await fetchLiveTickers();
      if (!active) return;
      setMarkets(result.markets);
      setTickerSource(result.source);
    };
    syncTickers();
    const timer = setInterval(syncTickers, 12000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const login = async (email, password) => {
    const data = await loginUser(email, password);
    localStorage.setItem("token", data.access_token);
    localStorage.removeItem("nx:demo:logged_out");
    setToken(data.access_token);
    await refreshPortfolioData(data.access_token);
    return data;
  };

  const register = async (displayName, email, password, fundPassword, code, referralCode) => {
    const data = await registerUser(displayName, email, password, fundPassword, code, referralCode);
    localStorage.setItem("token", data.access_token);
    localStorage.removeItem("nx:demo:logged_out");
    setToken(data.access_token);
    await refreshPortfolioData(data.access_token);
    return data;
  };

  const sendCode = async (email) => sendVerificationCode(email);

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        holdings,
        spotOrders,
        tradeHistory,
        markets,
        tickerSource,
        loading,
        login,
        register,
        logout,
        sendCode,
        fetchUser: refreshPortfolioData,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
