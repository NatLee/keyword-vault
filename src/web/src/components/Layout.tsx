import {
  BookOpen,
  ShieldCheck,
  GitCompareArrows,
  KeyRound,
  LayoutDashboard,
  ListTree,
  LogOut,
  Menu,
  Monitor,
  Moon,
  Settings,
  Sun,
  X,
  type LucideIcon,
} from "lucide-react";
import { Component, Suspense, useEffect, useState, type ReactNode } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router";
import { useApp, useUser } from "../context";
import { Loading } from "./ui";
import { ROLE_LABEL } from "../lib/format";
import { applyTheme, storedTheme, type ThemeChoice } from "../lib/theme";

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

const NAV: NavItem[] = [
  { to: "/", label: "工作台", icon: LayoutDashboard, end: true },
  { to: "/keywords", label: "語法庫", icon: KeyRound },
  { to: "/inspect", label: "語法解剖", icon: ListTree },
  { to: "/compare", label: "語法比對", icon: GitCompareArrows },
  { to: "/guide", label: "語法說明", icon: BookOpen },
  { to: "/settings", label: "設定", icon: Settings },
  { to: "/connections", label: "連線與存取", icon: ShieldCheck },
];

function Brand() {
  return (
    <Link to="/" className="vault-brand">
      <img src="/favicon.svg" alt="" />
      <span>
        <span className="vault-brand-name">Keyword Vault</span>
        <span className="vault-brand-note">關鍵字典藏室</span>
      </span>
    </Link>
  );
}

function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav className="vault-nav" aria-label="主要導覽">
      {NAV.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={onNavigate}
          className={({ isActive }) =>
            `vault-nav-link ${isActive ? "active" : ""}`
          }
        >
          <Icon className="size-4" />
          {label}
        </NavLink>
      ))}
    </nav>
  );
}

const THEMES: { value: ThemeChoice; label: string; icon: LucideIcon }[] = [
  { value: "light", label: "淺色", icon: Sun },
  { value: "dark", label: "深色", icon: Moon },
  { value: "system", label: "跟系統", icon: Monitor },
];

export function ThemeToggle() {
  const [theme, setTheme] = useState<ThemeChoice>(storedTheme);
  useEffect(() => applyTheme(theme), [theme]);
  return (
    <div className="segmented" role="radiogroup" aria-label="外觀">
      {THEMES.map(({ value, label, icon: Icon }) => (
        <button
          key={value}
          role="radio"
          aria-checked={theme === value}
          title={label}
          onClick={() => setTheme(value)}
        >
          <Icon className="size-4" />
          <span className="visually-hidden">{label}</span>
        </button>
      ))}
    </div>
  );
}

/**
 * 頁面下載失敗（斷線，或剛升級、舊檔已經不在）時說清楚，並讓人重新載入；
 * 沒有這一層的話，整個畫面會變成空白。
 */
class ChunkBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <PageBody>
        <div role="alert" className="flex flex-col items-start gap-3">
          <h1 className="text-xl font-semibold">這一頁打不開</h1>
          <p>可能是網路斷了，或系統剛更新過。重新載入通常就會好。</p>
          <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
            重新載入
          </button>
        </div>
      </PageBody>
    );
  }
}

export function Layout() {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const { logout, meta } = useApp();
  const user = useUser();
  useEffect(() => setOpen(false), [location.pathname]);
  useEffect(() => {
    if (!open) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open]);
  return (
    <div className="vault-shell min-h-screen">
      <a href="#workspace" className="skip-link">
        跳到工作區
      </a>
      <header className="vault-masthead">
        <div className="vault-masthead-inner">
          <Brand />
          <div className={`vault-navigation ${open ? "is-open" : ""}`}>
            <SidebarNav onNavigate={() => setOpen(false)} />
            <div className="navigation-theme">
              <ThemeToggle />
            </div>
          </div>
          <div className="vault-account">
            <span className="vault-user">
              <strong>{user.display_name}</strong>
              <span>{ROLE_LABEL[user.role]}</span>
            </span>
            <button
              className="btn btn-ghost px-2"
              onClick={() => void logout()}
              aria-label="登出"
              title="登出"
            >
              <LogOut className="size-4" />
            </button>
            <button
              className="vault-menu btn btn-ghost px-2"
              onClick={() => setOpen(!open)}
              aria-label={open ? "關閉選單" : "開啟選單"}
              aria-expanded={open}
            >
              {open ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>
          </div>
        </div>
      </header>
      <main id="workspace" className="min-w-0" tabIndex={-1}>
        <ChunkBoundary key={location.pathname}>
          <Suspense
            fallback={
              <PageBody>
                <Loading />
              </PageBody>
            }
          >
            <Outlet />
          </Suspense>
        </ChunkBoundary>
      </main>
      <footer className="vault-footer">
        <span>Keyword Vault v{meta?.version ?? "1.0"}・好語法，值得典藏。</span>
        <Link to="/guide">語法參考 →</Link>
      </footer>
    </div>
  );
}

export function PageBody({ children }: { children: ReactNode }) {
  return (
    <div className="workspace-body">
      {children}
    </div>
  );
}
