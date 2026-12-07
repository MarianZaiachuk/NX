import { NavLink, useNavigate } from "react-router-dom";
import {
  Activity,
  BarChart2,
  Briefcase,
  Globe,
  LayoutDashboard,
  Moon,
  RotateCcw,
  ShieldCheck,
  Sun,
  User,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { IS_DEMO_MODE, resetDemoState } from "../lib/demoBackend";

export default function BottomNav() {
  const { user, fetchUser } = useAuth();
  const { lang, toggleLang, t } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const navItems = [
    { to: "/app", label: t.nav.overview, icon: LayoutDashboard, end: true },
    { to: "/app/markets", label: t.nav.markets, icon: BarChart2, end: false },
    { to: "/app/trade", label: t.nav.trade, icon: Activity, end: false },
    { to: "/app/portfolio", label: t.nav.portfolio, icon: Briefcase, end: false },
    { to: "/app/account", label: t.nav.account, icon: User, end: false },
  ];

  if (user?.is_admin) {
    navItems.push({ to: "/admin", label: t.nav.admin, icon: ShieldCheck, end: false, desktopOnly: true });
  }

  const handleResetDemo = async () => {
    resetDemoState();
    await fetchUser();
    navigate("/app");
  };

  return (
    <>
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen bg-app-surface border-r border-app-border/10 px-4 py-6 justify-between">
        <div className="space-y-6">
          <button
            type="button"
            onClick={() => navigate("/app")}
            className="flex items-center gap-3 px-2 text-left w-full group"
          >
            <div className="w-9 h-9 rounded-xl bg-app-panel border border-app-border/10 flex items-center justify-center shrink-0 overflow-hidden shadow-subtle">
              <span className="font-bold text-sm tracking-tight text-app-text">NX</span>
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-[15px] tracking-tight text-app-text leading-tight">
                {t.brandName}
              </div>
              <div className="text-[11px] text-app-muted truncate">
                {IS_DEMO_MODE ? t.demoBadge : t.brandTagline}
              </div>
            </div>
          </button>

          <nav className="space-y-1" aria-label="Primary Navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3 py-2.5 rounded-xl text-[14px] font-medium transition-colors ${
                      isActive
                        ? "bg-nx-blue/10 text-nx-blue"
                        : "text-app-muted hover:text-app-text hover:bg-app-border/5"
                    }`
                  }
                >
                  <Icon size={18} strokeWidth={1.8} />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2 pt-4 border-t border-app-border/10">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="lang-toggle"
              onClick={toggleLang}
              className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-app-panel border border-app-border/10 text-xs font-medium text-app-text hover:bg-app-border/5 transition-colors"
            >
              <Globe size={14} />
              <span>{lang === "en" ? "EN" : "UA"}</span>
            </button>

            <button
              type="button"
              data-testid="theme-toggle"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-app-panel border border-app-border/10 text-xs font-medium text-app-text hover:bg-app-border/5 transition-colors"
            >
              {theme === "dark" ? <Sun size={14} /> : <Moon size={14} />}
              <span>{theme === "dark" ? t.account.light : t.account.dark}</span>
            </button>
          </div>

          {IS_DEMO_MODE && (
            <button
              type="button"
              onClick={handleResetDemo}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-app-border/10 text-xs font-medium text-app-muted hover:text-app-text hover:bg-app-border/5 transition-colors"
            >
              <RotateCcw size={13} />
              <span>{t.actions.resetDemo}</span>
            </button>
          )}
        </div>
      </aside>

      {/* Mobile Compact Header */}
      <header className="lg:hidden sticky top-0 z-30 h-14 bg-app-bg/90 backdrop-blur-xl border-b border-app-border/10 px-4 flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigate("/app")}
          className="flex items-center gap-2.5"
        >
          <div className="w-8 h-8 rounded-lg bg-app-surface border border-app-border/10 flex items-center justify-center">
            <span className="font-bold text-xs tracking-tight text-app-text">NX</span>
          </div>
          <div className="text-left">
            <span className="font-semibold text-[15px] tracking-tight text-app-text">{t.brandName}</span>
            {IS_DEMO_MODE && (
              <span className="ml-2 text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-nx-blue/10 text-nx-blue">
                {t.demoBadge}
              </span>
            )}
          </div>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleLang}
            className="px-2.5 py-1.5 rounded-lg bg-app-surface border border-app-border/10 text-xs font-medium text-app-text"
          >
            {lang === "en" ? "EN" : "UA"}
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="p-1.5 rounded-lg bg-app-surface border border-app-border/10 text-app-text"
          >
            {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
          </button>
        </div>
      </header>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile Navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-app-surface/95 backdrop-blur-xl border-t border-app-border/10 pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 h-16">
          {navItems
            .filter((item) => !item.desktopOnly)
            .map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors ${
                      isActive ? "text-nx-blue" : "text-app-muted hover:text-app-text"
                    }`
                  }
                >
                  <Icon size={19} strokeWidth={1.8} />
                  <span className="truncate max-w-full px-1">{item.label}</span>
                </NavLink>
              );
            })}
        </div>
      </nav>
    </>
  );
}
