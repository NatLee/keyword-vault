import { KeyRound, Link2, RefreshCw, ScrollText, ShieldCheck, SquareCode } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { api } from "../api";
import { CopyBlock } from "../components/Expression";
import { PageBody } from "../components/Layout";
import { Badge, Dialog, ErrorBanner, Loading, PageHeader, Spinner, useConfirm, useToast } from "../components/ui";
import { useUser } from "../context";
import {
  accessRequest,
  DISABLED_LABEL,
  labels,
  OUTCOME_LABEL,
  providerError,
  SCOPE_LABEL,
  TRANSPORT_LABEL,
  type AccessEvent,
  type Client,
  type Credential,
  type Overview,
  type Provider,
  type Usage,
} from "../lib/access";
import { dateTime, whenText } from "../lib/format";
import { errorText, useAsync } from "../lib/hooks";
import "../access.css";

const SCOPES = Object.keys(SCOPE_LABEL);
const LIVE_FIRST = (a: { revoked_at: string | null }, b: { revoked_at: string | null }) =>
  Number(a.revoked_at !== null) - Number(b.revoked_at !== null);

const toggle = (values: string[], value: string) =>
  values.includes(value) ? values.filter((v) => v !== value) : [...values, value];

function Section({ icon: Icon, title, hint, children, className = "" }: {
  icon: typeof KeyRound;
  title: string;
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`access-section ${className}`}>
      <header>
        <h2>
          <Icon className="size-5" aria-hidden />
          {title}
        </h2>
        {hint && <p>{hint}</p>}
      </header>
      {children}
    </section>
  );
}

/** 送出一個動作：進行中不能重複按，失敗的原因留在動作旁邊，不會被重新整理蓋掉。 */
function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, run };
}

function LifeBadge({ revoked, expires }: { revoked: string | null; expires: string }) {
  if (revoked) return <Badge>已撤銷</Badge>;
  return new Date(expires).getTime() < Date.now() ? <Badge>已過期</Badge> : <Badge tone="green">有效</Badge>;
}

function Credentials({ items, onChanged }: { items?: Credential[]; onChanged: () => Promise<void> }) {
  const toast = useToast();
  const [confirmation, ask] = useConfirm();
  const { busy, error, run } = useAction();
  const [name, setName] = useState("");
  const [days, setDays] = useState(30);
  const [scopes, setScopes] = useState(SCOPES.filter((scope) => scope !== "queries:read"));
  const [audiences, setAudiences] = useState(["api", "mcp"]);
  const [secret, setSecret] = useState<string | null>(null);
  const createButton = useRef<HTMLButtonElement>(null);

  const create = () =>
    run(async () => {
      const result = await accessRequest<{ credential: Credential; token: string }>("/credentials", "POST", {
        name: name.trim(),
        scopes,
        audiences,
        expires_in_days: days,
      });
      setSecret(result.token);
      setName("");
      await onChanged();
    });

  return (
    <Section
      icon={KeyRound}
      title="API 金鑰"
      hint="讓外部工具用你的身分讀語法。工具看得到的和你一樣多，不能寫入。"
      className="access-credentials"
    >
      <div className="access-columns">
        <div>
          {!items && <Loading />}
          {items?.length === 0 && <p className="access-empty">尚未建立 API 金鑰。</p>}
          {items &&
            [...items].sort(LIVE_FIRST).map((c) => (
              <article className={`access-record ${c.revoked_at ? "is-over" : ""}`} key={c.id}>
                <div>
                  <h3>
                    {c.name} <LifeBadge revoked={c.revoked_at} expires={c.expires_at} />
                  </h3>
                  <p>
                    <code>{c.prefix}…</code>
                  </p>
                  <p>
                    {labels(c.scopes, SCOPE_LABEL)}・{labels(c.audiences, TRANSPORT_LABEL)}
                  </p>
                  <p>
                    {dateTime(c.expires_at)} 到期・
                    {c.last_used_at ? (
                      <span title={dateTime(c.last_used_at)}>{whenText(c.last_used_at, "用過")}</span>
                    ) : (
                      "尚未使用"
                    )}
                  </p>
                </div>
                {!c.revoked_at && (
                  <button
                    className="btn btn-danger-quiet"
                    onClick={() =>
                      ask({
                        title: "撤銷 API 金鑰",
                        body: (
                          <p>
                            要撤銷「<strong>{c.name}</strong>」（{c.prefix}…）嗎？正在用它的工具會馬上連不上，而且撤銷之後不能恢復，只能重新建立。
                          </p>
                        ),
                        confirm: "確定撤銷",
                        run: async () => {
                          await accessRequest(`/credentials/${encodeURIComponent(c.id)}`, "DELETE");
                          toast(`已撤銷「${c.name}」`);
                          await onChanged();
                        },
                      })
                    }
                  >
                    撤銷 <span className="visually-hidden">{c.name}</span>
                  </button>
                )}
              </article>
            ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void create();
          }}
        >
          <h3>建立新的金鑰</h3>
          <div className="access-key-basics">
            <div>
              <label className="label" htmlFor="key-name">
                金鑰名稱
              </label>
              <input
                id="key-name"
                className="input"
                required
                maxLength={80}
                placeholder="例如：每週報表"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="key-days">
                有效天數
              </label>
              <input
                id="key-days"
                className="input"
                type="number"
                min={1}
                max={90}
                required
                value={days}
                onChange={(e) => setDays(Number(e.target.value))}
              />
            </div>
          </div>
          <fieldset>
            <legend>允許的權限</legend>
            {SCOPES.map((scope) => (
              <label key={scope}>
                <input type="checkbox" checked={scopes.includes(scope)} onChange={() => setScopes(toggle(scopes, scope))} />
                {SCOPE_LABEL[scope]} <code>{scope}</code>
              </label>
            ))}
          </fieldset>
          <fieldset className="is-inline">
            <legend>允許的通道</legend>
            {["api", "mcp"].map((v) => (
              <label key={v}>
                <input type="checkbox" checked={audiences.includes(v)} onChange={() => setAudiences(toggle(audiences, v))} />
                {TRANSPORT_LABEL[v]}
              </label>
            ))}
          </fieldset>
          {error && <ErrorBanner message={error} />}
          <button ref={createButton} className="btn btn-primary" disabled={busy || !scopes.length || !audiences.length}>
            {busy && <Spinner />} 建立 API 金鑰
          </button>
          <p className="hint">最多 90 天。金鑰原值只在建立後顯示一次。</p>
        </form>
      </div>
      <Dialog
        open={secret !== null}
        wide
        title="請保存這次建立的金鑰"
        closeLabel="關閉金鑰原值"
        cancel={false}
        backdropCloses={false}
        returnFocus={createButton}
        onClose={() => setSecret(null)}
      >
        <CopyBlock
          heading={<p className="text-sm">關閉後就再也看不到原值，請現在存到安全的地方。</p>}
          text={secret ?? ""}
          copyLabel="複製金鑰"
          copyClass="btn btn-primary"
        />
      </Dialog>
      {confirmation}
    </Section>
  );
}

function Grants({ items, onChanged }: { items?: Overview["grants"]; onChanged: () => Promise<void> }) {
  const toast = useToast();
  const [confirmation, ask] = useConfirm();
  return (
    <Section icon={ShieldCheck} title="應用授權" hint="你同意過可以代表你讀語法的應用程式。">
      {!items && <Loading />}
      {items?.length === 0 && <p className="access-empty">尚未授權任何應用程式。</p>}
      {items &&
        [...items].sort(LIVE_FIRST).map((g) => (
          <article className={`access-record ${g.revoked_at ? "is-over" : ""}`} key={g.id}>
            <div>
              <h3>
                {g.client_name} <LifeBadge revoked={g.revoked_at} expires={g.expires_at} />
              </h3>
              <p>
                {labels(g.scopes, SCOPE_LABEL)}・<code>{g.resource}</code>
              </p>
              <p>{dateTime(g.expires_at)} 到期</p>
            </div>
            {!g.revoked_at && (
              <button
                className="btn btn-danger-quiet"
                onClick={() =>
                  ask({
                    title: "撤銷應用授權",
                    body: (
                      <p>
                        要撤銷「<strong>{g.client_name}</strong>」的授權嗎？它會馬上讀不到你的語法；要再使用，得重新走一次授權。
                      </p>
                    ),
                    confirm: "確定撤銷",
                    run: async () => {
                      await accessRequest(`/grants/${encodeURIComponent(g.id)}`, "DELETE");
                      toast(`已撤銷「${g.client_name}」的授權`);
                      await onChanged();
                    },
                  })
                }
              >
                撤銷應用 <span className="visually-hidden">{g.client_name}</span>
              </button>
            )}
          </article>
        ))}
      {confirmation}
    </Section>
  );
}

function Identities({
  providers,
  identities,
  onChanged,
}: {
  providers?: Provider[];
  identities?: Overview["identities"];
  onChanged: () => Promise<void>;
}) {
  const toast = useToast();
  const [confirmation, ask] = useConfirm();
  const { busy, error, run } = useAction();
  return (
    <Section
      icon={Link2}
      title="帳號綁定"
      hint="綁定之後，可以改用第三方帳號登入同一個帳號。只看你在這裡綁定的，不會依電子郵件合併。"
    >
      {error && <ErrorBanner message={error} />}
      {!providers && <Loading />}
      {providers?.map((p) => {
        const identity = identities?.find((i) => i.provider === p.provider);
        return (
          <article className="access-record" key={p.provider}>
            <div>
              <h3>{p.name}</h3>
              <p>
                {identity
                  ? `${identity.subject_mask}・${dateTime(identity.linked_at)} 綁定`
                  : p.enabled
                    ? "尚未綁定"
                    : (DISABLED_LABEL[p.disabled_code ?? ""] ?? "目前無法使用。")}
              </p>
            </div>
            {identity ? (
              <button
                className="btn btn-danger-quiet"
                onClick={() =>
                  ask({
                    title: `解除 ${p.name} 綁定`,
                    body: (
                      <p>
                        要解除 {p.name}（{identity.subject_mask}）嗎？之後不能再用它登入；需要的話可以重新綁定。
                      </p>
                    ),
                    confirm: "確定解除",
                    run: async () => {
                      await accessRequest(`/identities/${encodeURIComponent(identity.id)}`, "DELETE");
                      toast(`已解除 ${p.name}`);
                      await onChanged();
                    },
                  })
                }
              >
                解除 {p.name}
              </button>
            ) : (
              <button
                className="btn btn-secondary"
                disabled={!p.enabled || busy}
                onClick={() =>
                  void run(async () => {
                    const r = await accessRequest<{ authorization_url: string }>(
                      `/identities/${encodeURIComponent(p.provider)}/link`,
                      "POST",
                      {},
                    );
                    window.location.assign(r.authorization_url);
                  })
                }
              >
                綁定 {p.name}
              </button>
            )}
          </article>
        );
      })}
      {confirmation}
    </Section>
  );
}

/** 每日嘗試次數。兩週以內每根都標數字和日期；更長就隔幾天標一次，數字看提示或下面的表。 */
function DailyBars({ usage }: { usage: Usage }) {
  const max = Math.max(1, ...usage.daily.map((d) => d.attempts));
  const every = usage.daily.length <= 14 ? 1 : usage.daily.length <= 31 ? 5 : 15;
  return (
    <>
      <div
        className="access-bars"
        role="img"
        aria-label={`最近 ${usage.days} 天每日實際操作次數，最多的一天 ${Math.max(0, ...usage.daily.map((d) => d.attempts))} 次`}
        style={{ gridTemplateColumns: `repeat(${usage.daily.length},minmax(0,1fr))` }}
      >
        {usage.daily.map((d, i) => (
          <div key={d.date}>
            <span className="bar-tip">
              {d.date}
              <b>{d.attempts} 次</b>
              成功 {d.successes}・失敗 {d.failures}・待完成 {d.pending}
            </span>
            {every === 1 && d.attempts > 0 && <span className="bar-value">{d.attempts}</span>}
            <span className={`bar ${d.attempts === 0 ? "is-zero" : ""}`} style={{ height: `${(d.attempts / max) * 100}%` }} />
            {i % every === 0 && <small>{d.date.slice(5).replace("-", "/")}</small>}
          </div>
        ))}
      </div>
      <details className="access-daily">
        <summary>每日數字</summary>
        <div className="access-table">
          <table>
            <thead>
              <tr>
                <th>日期（UTC）</th>
                <th>嘗試</th>
                <th>成功</th>
                <th>失敗</th>
                <th>待完成</th>
              </tr>
            </thead>
            <tbody>
              {[...usage.daily].reverse().map((d) => (
                <tr key={d.date}>
                  <td>{d.date}</td>
                  <td>{d.attempts}</td>
                  <td>{d.successes}</td>
                  <td>{d.failures}</td>
                  <td>{d.pending}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}

interface EventPage {
  items: AccessEvent[];
  next_cursor: string | null;
}

function Ledger({ refresh }: { refresh: number }) {
  const admin = useUser().role === "admin";
  const [period, setPeriod] = useState(7);
  const [transport, setTransport] = useState("");
  const [outcome, setOutcome] = useState("");
  const [owner, setOwner] = useState("");
  const accounts = useAsync(() => (admin ? api.users() : Promise.resolve([])), [admin]);
  const query = new URLSearchParams({
    days: String(period),
    ...(transport ? { transport } : {}),
    ...(owner ? { user_id: owner } : {}),
    ...(outcome ? { outcome } : {}),
  }).toString();
  const { data, error, stale } = useAsync(async () => {
    const [usage, events] = await Promise.all([
      accessRequest<Usage>(`/usage?${query}`),
      accessRequest<EventPage>(`/events?${query}`),
    ]);
    return { query, usage, events };
  }, [query, refresh]);

  // 往前翻的紀錄跟著它的那一批資料走；換了篩選就作廢
  const [earlier, setEarlier] = useState<{ base: object; page: EventPage } | null>(null);
  const [paging, setPaging] = useState<object | null>(null);
  // 連按兩下時 state 還沒更新，要用 ref 擋
  const requested = useRef<object | null>(null);
  const [pageError, setPageError] = useState<{ base: object; message: string } | null>(null);
  const shown = data && (earlier?.base === data ? earlier.page : data.events);

  const loadEarlier = async () => {
    if (!data || !shown?.next_cursor || requested.current === data) return;
    requested.current = data;
    setPaging(data);
    setPageError(null);
    try {
      const next = await accessRequest<EventPage>(`/events?${data.query}&cursor=${encodeURIComponent(shown.next_cursor)}`);
      const seen = new Set<string>();
      const items = [...shown.items, ...next.items].filter((e) => !seen.has(e.id) && seen.add(e.id));
      setEarlier({ base: data, page: { items, next_cursor: next.next_cursor } });
    } catch (e) {
      setPageError({ base: data, message: errorText(e) });
    } finally {
      if (requested.current === data) requested.current = null;
      setPaging((current) => (current === data ? null : current));
    }
  };

  return (
    <Section icon={ScrollText} title="用量與存取紀錄" className="access-ledger">
      <div className="access-filters">
        <label>
          日期範圍
          <select className="input" value={period} onChange={(e) => setPeriod(Number(e.target.value))}>
            {[7, 30, 90].map((n) => (
              <option key={n} value={n}>
                最近 {n} 天
              </option>
            ))}
          </select>
        </label>
        <label>
          通道
          <select className="input" value={transport} onChange={(e) => setTransport(e.target.value)}>
            <option value="">API 與 MCP</option>
            <option value="api">API</option>
            <option value="mcp">MCP</option>
          </select>
        </label>
        <label>
          結果
          <select className="input" value={outcome} onChange={(e) => setOutcome(e.target.value)}>
            <option value="">全部</option>
            {Object.entries(OUTCOME_LABEL).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        {admin && (
          <label>
            使用者
            <select className="input" value={owner} onChange={(e) => setOwner(e.target.value)}>
              <option value="">只看我自己</option>
              <option value="all">所有人</option>
              {accounts.data?.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.display_name}（{a.username}）
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {error && <ErrorBanner message={error} />}
      {!data && !error && <Loading />}
      {data && shown && (
        <div className={stale ? "is-stale" : ""} aria-busy={stale}>
          <p className="access-range" role="status">
            {stale ? "更新中…" : `UTC · 最近 ${data.usage.days} 天`}
          </p>
          <dl className="access-totals">
            {(
              [
                ["attempts", "嘗試"],
                ["successes", "成功"],
                ["failures", "失敗"],
                ["pending", "待完成"],
              ] as const
            ).map(([key, label]) => (
              <div key={key}>
                <dt>{label}</dt>
                <dd>{data.usage.totals[key].toLocaleString()}</dd>
              </div>
            ))}
          </dl>
          {data.usage.totals.attempts === 0 ? (
            <p className="access-empty">這個範圍還沒有操作紀錄。用金鑰或授權的應用讀過語法，就會記在這裡。</p>
          ) : (
            <DailyBars usage={data.usage} />
          )}
          {shown.items.length > 0 && (
            <div className="access-table">
              <table>
                <thead>
                  <tr>
                    <th>時間</th>
                    <th>通道／操作</th>
                    <th>結果</th>
                    <th>耗時</th>
                    <th>請求編號</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.items.map((e) => (
                    <tr key={e.id}>
                      <td className="whitespace-nowrap">{dateTime(e.at)}</td>
                      <td>
                        {TRANSPORT_LABEL[e.transport] ?? e.transport} <code>{e.operation}</code>
                      </td>
                      <td className={`whitespace-nowrap ${e.outcome === "failure" ? "is-failure" : ""}`}>
                        {OUTCOME_LABEL[e.outcome] ?? e.outcome}（{e.status}）
                      </td>
                      <td className="whitespace-nowrap">{e.duration_ms} ms</td>
                      <td>
                        <code>{e.request_id}</code>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {pageError?.base === data && <ErrorBanner message={pageError.message} />}
          {shown.next_cursor && (
            <button className="btn btn-secondary mt-4" disabled={paging === data || stale} onClick={() => void loadEarlier()}>
              載入較早紀錄
            </button>
          )}
          <p className="hint mt-4">只計實際讀取語法的操作，MCP 的協定探索不算。紀錄裡沒有金鑰、語法內容或結果。</p>
        </div>
      )}
    </Section>
  );
}

function Clients({ onChanged }: { onChanged: () => Promise<void> }) {
  const toast = useToast();
  const [confirmation, ask] = useConfirm();
  const { data, error: loadError, reload } = useAsync(() => accessRequest<{ items: Client[] }>("/clients"), []);
  const { busy, error, run } = useAction();
  const [name, setName] = useState("");
  const [redirect, setRedirect] = useState("");
  const register = () =>
    run(async () => {
      await accessRequest("/clients", "POST", {
        client_name: name.trim(),
        redirect_uris: redirect
          .split("\n")
          .map((v) => v.trim())
          .filter(Boolean),
        token_endpoint_auth_method: "none",
        grant_types: ["authorization_code", "refresh_token"],
        response_types: ["code"],
      });
      toast(`已註冊「${name.trim()}」`);
      setName("");
      setRedirect("");
      await reload();
    });
  return (
    <Section icon={SquareCode} title="註冊應用程式" hint="管理員登記之後，這些應用程式才能請成員授權。">
      <div className="access-columns">
        <div>
          {loadError && <ErrorBanner message={loadError} />}
          {data?.items.length === 0 && <p className="access-empty">還沒有註冊任何應用程式。</p>}
          {data?.items.map((c) => (
            <article className="access-record" key={c.client_id}>
              <div>
                <h3>
                  {c.client_name} {c.self_registered && <Badge tone="amber">自行登記</Badge>}
                </h3>
                <p>
                  應用編號 <code>{c.client_id}</code>
                </p>
                {c.redirect_uris.map((uri) => (
                  <p key={uri}>
                    回呼 <code>{uri}</code>
                  </p>
                ))}
              </div>
              <button
                className="btn btn-danger-quiet"
                onClick={() =>
                  ask({
                    title: "刪除應用程式",
                    body: (
                      <p>
                        要刪除「<strong>{c.client_name}</strong>」嗎？所有人給它的授權會一起刪掉，它會馬上連不上；要再使用，得重新註冊，每個人也要重新授權。
                      </p>
                    ),
                    confirm: "確定刪除",
                    run: async () => {
                      await accessRequest(`/clients/${encodeURIComponent(c.client_id)}`, "DELETE");
                      toast(`已刪除「${c.client_name}」`);
                      await Promise.all([reload(), onChanged()]);
                    },
                  })
                }
              >
                刪除應用 <span className="visually-hidden">{c.client_name}</span>
              </button>
            </article>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void register();
          }}
        >
          <label className="label" htmlFor="client-name">
            應用名稱
          </label>
          <input
            id="client-name"
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={80}
            required
          />
          <label className="label" htmlFor="client-redirect">
            回呼網址（每行一個 HTTPS 或 loopback URI）
          </label>
          <textarea
            id="client-redirect"
            className="input min-h-20"
            value={redirect}
            onChange={(e) => setRedirect(e.target.value)}
            required
          />
          {error && <ErrorBanner message={error} />}
          <button className="btn btn-secondary mt-4" disabled={busy}>
            {busy && <Spinner />} 註冊應用
          </button>
        </form>
      </div>
      {confirmation}
    </Section>
  );
}

export function Access() {
  const user = useUser();
  const overview = useAsync(() => accessRequest<Overview>("/overview"), []);
  const providers = useAsync(() => accessRequest<{ items: Provider[] }>("/providers"), []);
  const [refresh, setRefresh] = useState(0);
  const failure = providerError();
  const loadError = overview.error ?? providers.error;
  return (
    <PageBody>
      <PageHeader
        title="連線與存取"
        subtitle="你的 API 金鑰、授權過的應用，和它們實際讀了什麼。"
        actions={
          <button
            className="btn btn-secondary"
            onClick={() => {
              void overview.reload();
              void providers.reload();
              setRefresh((n) => n + 1);
            }}
          >
            <RefreshCw className="size-4" /> 重新整理
          </button>
        }
      />
      <div className="access-desk">
        {failure && <ErrorBanner message={failure} />}
        {loadError && <ErrorBanner message={loadError} />}
        <Credentials items={overview.data?.credentials} onChanged={overview.reload} />
        <Ledger refresh={refresh} />
        <Grants items={overview.data?.grants} onChanged={overview.reload} />
        <Identities providers={providers.data?.items} identities={overview.data?.identities} onChanged={overview.reload} />
        {user.role === "admin" && <Clients onChanged={overview.reload} />}
      </div>
    </PageBody>
  );
}
