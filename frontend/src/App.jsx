import { BrowserRouter, HashRouter, Navigate, Route, Routes } from "react-router-dom";
import ProtectedRouteAdmin from "./components/ProtectedRouteAdmin";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { LanguageProvider } from "./context/LanguageContext";
import { ThemeProvider } from "./context/ThemeContext";
import { IS_DEMO_MODE } from "./lib/demoBackend";
import Admin from "./pages/Admin";
import Assets from "./pages/Assets";
import Home from "./pages/Home";
import Kyc from "./pages/Kyc";
import Login from "./pages/Login";
import Markets from "./pages/Markets";
import Register from "./pages/Register";
import TradingTerminal from "./pages/TradingTerminal";
import UserCenter from "./pages/UserCenter";

function ProtectedRoute({ children }) {
  const { token, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen bg-app-bg flex items-center justify-center text-sm text-app-muted">
        Loading...
      </div>
    );
  }
  return token ? children : <Navigate to="/login" replace />;
}

export default function App() {
  const Router = IS_DEMO_MODE ? HashRouter : BrowserRouter;

  return (
    <ThemeProvider>
      <LanguageProvider>
        <AuthProvider>
          <Router>
            <Routes>
              <Route path="/" element={<Navigate to="/app" replace />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route
                path="/app"
                element={
                  <ProtectedRoute>
                    <Home />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/app/markets"
                element={
                  <ProtectedRoute>
                    <Markets />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/app/trade"
                element={
                  <ProtectedRoute>
                    <TradingTerminal />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/app/portfolio"
                element={
                  <ProtectedRoute>
                    <Assets />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/app/account"
                element={
                  <ProtectedRoute>
                    <UserCenter />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/app/kyc"
                element={
                  <ProtectedRoute>
                    <Kyc />
                  </ProtectedRoute>
                }
              />
              <Route path="/app/discovery" element={<Navigate to="/app/markets" replace />} />
              <Route path="/app/assets" element={<Navigate to="/app/portfolio" replace />} />
              <Route path="/app/user-center" element={<Navigate to="/app/account" replace />} />
              <Route
                path="/admin"
                element={
                  <ProtectedRouteAdmin>
                    <Admin />
                  </ProtectedRouteAdmin>
                }
              />
              <Route path="*" element={<Navigate to="/app" replace />} />
            </Routes>
          </Router>
        </AuthProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}
