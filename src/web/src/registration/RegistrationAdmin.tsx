import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "../api";
import { ErrorBanner, Loading } from "../components/ui";
import { dateTime } from "../lib/format";
import { registrationRequest, type Mode, type Page, type Policy, type Registration, type RegistrationEvent, type Status } from "./api";
import "./registration.css";
const modes: Record<Mode, string> = { closed: "關閉", approval: "審核後開通", open: "開放" };
const modeHints: Record<Mode, string> = {
  closed: "停止收新的申請；已經送出的還是可以審核。",
  approval: "任何人都能申請，管理員核准後才能登入。",
  open: "註冊後立即開通，不用審核。",
};
const statuses: Record<Status, string> = { pending: "待審核", active: "已開通", rejected: "已拒絕" };
const providers: Record<Registration["provider"], string> = { password: "帳號密碼", google: "Google", github: "GitHub" };
function eventText(event: RegistrationEvent) {
  if (event.action === "policy_changed") return `更改註冊方式：${modes[event.mode as Mode] ?? event.mode}`;
  return `${event.action === "registered" ? "提交申請" : event.action === "approved" ? "核准申請" : "拒絕申請"} #${event.registration_id}`;
}
function appendUnique<T extends { id: number }>(current: T[], incoming: T[]) { const ids = new Set(current.map(item => item.id)); return [...current, ...incoming.filter(item => !ids.has(item.id))]; }
export function RegistrationAdmin({ onReviewed }: { onReviewed?: () => void }) {
  const [policy, setPolicy] = useState<Policy | null>(null);
  const [mode, setMode] = useState<Mode>("closed");
  const [status, setStatus] = useState<Status>("pending");
  const [queue, setQueue] = useState<Page<Registration>>({ items: [], next_cursor: null });
  const [audit, setAudit] = useState<Page<RegistrationEvent>>({ items: [], next_cursor: null });
  const [reasons, setReasons] = useState<Record<number, string>>({});
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const version = useRef(0);
  const locked = useRef(false);
  const paging = useRef(false);
  const [loadingPage, setLoadingPage] = useState(false);
  const reload = useCallback(async () => {
    const request = ++version.current;
    setLoading(true); setError(""); setQueue({ items: [], next_cursor: null });
    try {
      const [p, q, a] = await Promise.all([
        registrationRequest<Policy>("registration-policy"),
        registrationRequest<Page<Registration>>(`registrations?status=${status}&limit=50`),
        registrationRequest<Page<RegistrationEvent>>("registration-events?limit=50"),
      ]);
      if (request !== version.current) return;
      setPolicy(p); setMode(p.mode); setQueue(q); setAudit(a);
    } catch (e) { if (request === version.current) setError((e as Error).message); }
    finally { if (request === version.current) setLoading(false); }
  }, [status]);
  useEffect(() => { void reload(); return () => { version.current++; }; }, [reload]);
  async function mutate(work: () => Promise<void>) {
    if (locked.current) return;
    locked.current = true; setBusy(true); setError(""); setNotice("");
    try { await work(); }
    catch (e) {
      if (e instanceof ApiError && e.status === 409) { await reload(); setError("這筆申請已由其他管理員處理，清單已更新。"); }
      else setError((e as Error).message);
    } finally { locked.current = false; setBusy(false); }
  }
  async function review(item: Registration, decision: "approve" | "reject") {
    const reason = reasons[item.id]?.trim();
    if (decision === "reject" && !reason) return;
    await mutate(async () => {
      await registrationRequest<Registration>(`registrations/${item.id}/review`, "POST", { decision, ...(decision === "reject" ? { reason } : {}) });
      await reload(); onReviewed?.();
      setReasons(current => { const next = { ...current }; delete next[item.id]; return next; });
      setNotice(decision === "approve" ? `已核准 ${item.username}，現在可以登入。` : `已拒絕 ${item.username}。`);
    });
  }
  async function more(kind: "queue" | "audit") {
    const cursor = (kind === "queue" ? queue : audit).next_cursor;
    if (!cursor || paging.current) return;
    const request = version.current;
    paging.current = true; setLoadingPage(true); setError("");
    try {
      if (kind === "queue") {
        const page = await registrationRequest<Page<Registration>>(`registrations?status=${status}&limit=50&before=${cursor}`);
        if (request === version.current) setQueue(current => ({ items: appendUnique(current.items, page.items), next_cursor: page.next_cursor }));
      } else {
        const page = await registrationRequest<Page<RegistrationEvent>>(`registration-events?limit=50&before=${cursor}`);
        if (request === version.current) setAudit(current => ({ items: appendUnique(current.items, page.items), next_cursor: page.next_cursor }));
      }
    } catch (e) { if (request === version.current) setError((e as Error).message); }
    finally { paging.current = false; setLoadingPage(false); }
  }
  return (
    <section className="registration-admin card" aria-busy={busy || loading} aria-labelledby="registration-heading">
      <header>
        <h2 id="registration-heading">註冊與審核</h2>
        <p>決定新成員怎麼加入。新申請一律是一般成員，每一次處理都會留下紀錄。</p>
      </header>
      {error && <ErrorBanner message={error} />}
      {notice && (
        <p role="status" className="registration-notice">
          {notice}
        </p>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void mutate(async () => {
            const saved = await registrationRequest<Policy>("registration-policy", "PATCH", { mode });
            setPolicy(saved);
            await reload();
            setNotice("註冊方式已更新。");
          });
        }}
      >
        <div className="registration-controls">
          <label htmlFor="registration-mode">
            註冊方式
            <select
              id="registration-mode"
              aria-label="註冊方式"
              className="input"
              disabled={!policy || busy || loading}
              value={mode}
              onChange={(e) => setMode(e.target.value as Mode)}
            >
              {Object.entries(modes).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <button className="btn btn-secondary" disabled={!policy || busy || loading || mode === policy.mode}>
            儲存註冊方式
          </button>
        </div>
        <p className="hint mt-2">{modeHints[mode]}變更不影響既有成員。</p>
      </form>
      <section aria-labelledby="registration-queue-heading">
        <h3 id="registration-queue-heading">成員申請</h3>
        <div className="registration-controls">
          <label htmlFor="registration-status">
            申請狀態
            <select
              id="registration-status"
              aria-label="申請狀態"
              className="input"
              disabled={busy}
              value={status}
              onChange={(e) => {
                setNotice("");
                setStatus(e.target.value as Status);
              }}
            >
              {Object.entries(statuses).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className="btn btn-secondary" disabled={busy || loading} onClick={() => void reload()}>
            更新申請與紀錄
          </button>
        </div>
        {loading ? (
          <Loading label="正在載入申請…" />
        ) : !queue.items.length ? (
          <p className="registration-meta mt-4">沒有符合條件的申請。</p>
        ) : (
          <ul className="registration-ledger">
            {queue.items.map((item) => (
              <li key={item.id}>
                <div className="registration-record-header">
                  <div>
                    <h4>{item.display_name}</h4>
                    <p className="registration-meta">
                      {item.username}・用{providers[item.provider]}註冊・{statuses[item.status]}
                    </p>
                  </div>
                  <p className="registration-meta">{dateTime(item.created_at)} 申請</p>
                </div>
                {item.reviewed_at && (
                  <p className="registration-meta">
                    {dateTime(item.reviewed_at)} 由管理員 #{item.reviewed_by} 處理
                  </p>
                )}
                {item.rejection_reason && <p>拒絕原因：{item.rejection_reason}</p>}
                {item.status === "pending" && (
                  <div className="registration-reason">
                    <button
                      type="button"
                      className="btn btn-primary"
                      aria-label={`核准 ${item.username}`}
                      disabled={busy || loading}
                      onClick={() => void review(item, "approve")}
                    >
                      核准
                    </button>
                    <div>
                      <label htmlFor={`registration-reason-${item.id}`}>{item.username} 的拒絕原因</label>
                      <textarea
                        id={`registration-reason-${item.id}`}
                        className="input"
                        maxLength={500}
                        value={reasons[item.id] ?? ""}
                        placeholder="不核准的話，寫下原因（最多 500 個字元）"
                        disabled={busy}
                        onChange={(e) => setReasons((current) => ({ ...current, [item.id]: e.target.value }))}
                      />
                      <button
                        type="button"
                        className="btn btn-secondary mt-2"
                        aria-label={`拒絕 ${item.username}`}
                        disabled={busy || loading || !reasons[item.id]?.trim()}
                        onClick={() => void review(item, "reject")}
                      >
                        拒絕
                      </button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
        {queue.next_cursor && (
          <button type="button" className="btn btn-secondary" disabled={busy || loading || loadingPage} onClick={() => void more("queue")}>
            載入更多申請
          </button>
        )}
      </section>
      <section aria-labelledby="registration-audit-heading">
        <h3 id="registration-audit-heading">註冊處理紀錄</h3>
        {!audit.items.length && <p className="registration-meta mt-4">尚無註冊處理紀錄。</p>}
        <ul className="registration-ledger">
          {audit.items.map((event) => (
            <li key={event.id}>
              <p>{eventText(event)}</p>
              <p className="registration-meta">
                {dateTime(event.created_at)}・
                {event.actor_username ?? (event.actor_id ? `帳號 #${event.actor_id}` : "註冊申請者")}
              </p>
              {event.reason && <p>{event.reason}</p>}
            </li>
          ))}
        </ul>
        {audit.next_cursor && (
          <button type="button" className="btn btn-secondary" disabled={busy || loading || loadingPage} onClick={() => void more("audit")}>
            載入更多註冊紀錄
          </button>
        )}
      </section>
    </section>
  );
}
