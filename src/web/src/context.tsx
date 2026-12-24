import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, ApiError, UNAUTHORIZED_EVENT } from "./api";
import type { AuthState, Meta, User, SetupInput } from "./types";

interface AppState {
  meta: Meta | null;
  /** 登入狀態；載入前是 null。 */
  auth: AuthState | null;
  /** 讀不到登入狀態時的錯誤（後端沒開之類的） */
  authError: string | null;
  login: (username: string, password: string) => Promise<void>;
  setup: (input: SetupInput) => Promise<void>;
  logout: () => Promise<void>;
  /** 改了顯示名稱之後更新畫面上的名字 */
  setUser: (user: User) => void;
  drafts: Drafts;
}

/** 語法解剖裡還沒另存的草稿，照起點的編號放（練習語法是 null）。 */
export interface InspectorDraft {
  expression: string;
  filter: string;
  name: string;
}
type Drafts = Map<number | null, InspectorDraft>;

const Ctx = createContext<AppState | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [meta, setMeta] = useState<Meta | null>(null);
  const [auth, setAuth] = useState<AuthState | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  // 只放在記憶體裡：離開頁面再回來還在，登出或換人就清掉
  const [drafts] = useState<Drafts>(() => new Map());
  const userId = auth?.user?.id;
  useEffect(() => drafts.clear(), [drafts, userId]);

  useEffect(() => {
    api.meta().then(setMeta).catch(() => setMeta(null));
    api
      .authState()
      .then(setAuth)
      .catch((e) => setAuthError(e instanceof Error ? e.message : String(e)));
    const onUnauthorized = () => setAuth((a) => (a ? { ...a, user: null } : a));
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, []);

  const login = useCallback(async (username: string, password: string) => {
    const user = await api.login(username, password);
    setAuth({ setup_required: false, user });
  }, []);

  const setup = useCallback(async (input: SetupInput) => {
    try {
      const user = await api.setup(input);
      setAuth({ setup_required: false, user });
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        // A conflict proves setup is closed, even if the refresh is offline.
        setAuth({ setup_required: false, user: null });
        try {
          const refreshed = await api.authState();
          // A login may finish while the stale setup-state request is pending.
          setAuth(current => current?.user ? current : { ...refreshed, setup_required: false });
        } catch { /* Keep the confirmed closed state. */ }
      }
      throw error;
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } finally {
      setAuth((a) => (a ? { ...a, user: null } : a));
    }
  }, []);

  const setUser = useCallback((user: User) => setAuth((a) => (a ? { ...a, user } : a)), []);

  const value = useMemo<AppState>(
    () => ({ meta, auth, authError, login, setup, logout, setUser, drafts }),
    [meta, auth, authError, login, setup, logout, setUser, drafts],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useApp must be used inside <AppProvider>");
  return v;
}

/** 目前登入的人；不在 <AppProvider> 裡或還沒登入時是 null（給可以獨立使用的元件）。 */
export function useOptionalUser(): User | null {
  return useContext(Ctx)?.auth?.user ?? null;
}

/** 同一次登入裡共用的草稿；不在 <AppProvider> 裡時只在這個元件裡有效。 */
export function useDrafts(): Drafts {
  const shared = useContext(Ctx)?.drafts;
  const [own] = useState<Drafts>(() => new Map());
  return shared ?? own;
}

/** 登入之後的頁面用：一定有使用者。 */
export function useUser(): User {
  const { auth } = useApp();
  if (!auth?.user) throw new Error("useUser must be used after sign-in");
  return auth.user;
}
