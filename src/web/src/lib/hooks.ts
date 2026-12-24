import { useCallback, useEffect, useRef, useState } from "react";

/**
 * 載入資料：回傳 data、錯誤、是否載入中，以及重新載入的函式。
 * `stale` 表示條件（deps）換了、新的還沒回來，畫面上的 data 是上一組條件的。
 * 新條件載入失敗時 data 會清掉，不會把舊的結果當成新的。
 */
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const seq = useRef(0);
  const load = useCallback(fn, deps);
  const [settled, setSettled] = useState<{ load: unknown }>({ load: null });
  const latest = useRef<unknown>(null);

  const reload = useCallback(async () => {
    const id = ++seq.current;
    setLoading(true);
    try {
      const v = await load();
      if (id !== seq.current) return;
      setData(v);
      setError(null);
    } catch (e) {
      if (id !== seq.current) return;
      setError(errorText(e));
      if (latest.current !== load) setData(undefined);
    }
    latest.current = load;
    setSettled({ load });
    setLoading(false);
  }, [load]);

  useEffect(() => {
    void reload();
    return () => {
      seq.current++;
    };
  }, [reload]);

  return { data, setData, error, loading, stale: settled.load !== load, reload };
}

/** 停止輸入 `ms` 毫秒後才更新的值（搜尋框、即時檢查語法用）。 */
export function useDebounced<T>(value: T, ms = 250): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), ms);
    return () => window.clearTimeout(timer);
  }, [value, ms]);
  return debounced;
}

export function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}
