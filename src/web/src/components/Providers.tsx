import { useEffect, useState } from "react";
import { LogIn } from "lucide-react";
import { ErrorBanner } from "./ui";
import {
  accessRequest,
  authorizeNext,
  providerError,
  type Provider,
} from "../lib/access";
export function Providers() {
  const [providers, setProviders] = useState<Provider[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    accessRequest<{ items: Provider[] }>("/providers")
      .then((v) => {
        if (active) setProviders(v.items);
      })
      .catch(() => {
        if (active)
          setError("第三方登入選項暫時無法載入。仍可使用其他已設定的方式登入。");
      });
    return () => {
      active = false;
    };
  }, []);
  const failure = providerError();
  const enabled = providers.filter((p) => p.enabled);
  // 沒有設定任何供應商的安裝不需要看到用不了的按鈕
  if (enabled.length === 0 && !failure && !error) return null;
  return (
    <div className="provider-login">
      {failure && <ErrorBanner message={failure} />}
      {enabled.length > 0 && (
        <>
          <p>已綁定帳號的第三方登入</p>
          <div className="provider-buttons">
            {enabled.map((p) => (
              <button
                key={p.provider}
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  const next = authorizeNext();
                  window.location.assign(p.login_start_url + (next ? `?next=${encodeURIComponent(next)}` : ""));
                }}
              >
                <LogIn className="size-4" />
                {p.name} 登入
              </button>
            ))}
          </div>
          <small>還沒綁定的話，先用帳號密碼登入，再到「連線與存取」綁定。</small>
        </>
      )}
      {error && <p role="status">{error}</p>}
    </div>
  );
}
