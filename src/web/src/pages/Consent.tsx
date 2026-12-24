import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import {
  accessRequest,
  SCOPE_LABEL,
  type Consent as PendingConsent,
} from "../lib/access";
import { Badge, ErrorBanner, Loading, Notice } from "../components/ui";
import { dateTime } from "../lib/format";
import "../access.css";
export function Consent() {
  const [params] = useSearchParams();
  const id = params.get("request_id");
  const [data, setData] = useState<PendingConsent | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    setData(null);
    if (!id) {
      setError("缺少授權請求編號。");
      return;
    }
    accessRequest<PendingConsent>(`/consents/${encodeURIComponent(id)}`)
      .then((v) => {
        if (active) setData(v);
      })
      .catch((e) => {
        if (active) setError(String(e.message));
      });
    return () => {
      active = false;
    };
  }, [id]);
  return (
    <section className="access-consent">
      <h1>應用程式授權</h1>
      {error && <ErrorBanner message={error} />}{" "}
      {!data && !error && <Loading label="讀取授權申請…" />}
      {data && (
        <>
          <h2>{data.client_name}</h2>
          <p>
            目前帳號：{data.user.display_name}（{data.user.username}）
          </p>
          {data.self_registered && (
            <Notice tone="warn">
              <strong>這個應用程式是自己登記的，管理員沒有查證過。</strong>
              名稱可以隨便取，請先確認下面的網站是你認得的；不確定就拒絕。
            </Notice>
          )}
          <dl>
            <dt>授權後前往的網站</dt>
            <dd>
              <code>{data.redirect_host}</code>
            </dd>
            <dt>請求權限</dt>
            <dd>
              <ul>
                {data.scopes.map((scope) => (
                  <li key={scope}>
                    {SCOPE_LABEL[scope] ?? scope} <code>{scope}</code>{" "}
                    {data.mutating_scopes.includes(scope) && <Badge tone="amber">可以改動資料</Badge>}
                  </li>
                ))}
              </ul>
            </dd>
            <dt>指定資源</dt>
            <dd>
              <code>{data.resource}</code>
            </dd>
            <dt>申請期限</dt>
            <dd>{dateTime(data.expires_at)}</dd>
          </dl>
          <p>
            {data.mutating_scopes.length > 0
              ? "授權範圍由伺服器保留；應用能用你的身分改動資料，但不會超過這個帳號原有的權限。"
              : "授權範圍由伺服器保留；應用仍只能讀取此帳號目前可見的語法。"}
            可隨時在連線與存取撤銷。
          </p>
          <form
            method="post"
            action={`/oauth/consent/${encodeURIComponent(data.request_id)}`}
          >
            <button className="btn btn-primary" name="decision" value="approve">
              同意授權
            </button>
            <button className="btn btn-secondary" name="decision" value="deny">
              拒絕
            </button>
          </form>
        </>
      )}
    </section>
  );
}
