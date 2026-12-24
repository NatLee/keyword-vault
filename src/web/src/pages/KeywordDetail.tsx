import { ArrowLeft, History, ListTree, MessageSquare, Pencil, Send, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { api } from "../api";
import { KeywordAudience } from "../components/Audience";
import { CopyBlock, DiffView, Expression } from "../components/Expression";
import { FavoriteButton, KeywordBadges, RefChip, TagLink } from "../components/KeywordBits";
import { KeywordEditor } from "../components/KeywordEditor";
import { QueryAnatomy } from "../components/QueryAnatomy";
import { PageBody } from "../components/Layout";
import {
  Badge,
  ConfirmDialog,
  ErrorBanner,
  Loading,
  Notice,
  PageHeader,
  Spinner,
  useConfirm,
  useToast,
  type Question,
} from "../components/ui";
import { useOptionalUser } from "../context";
import { dateTime, timeAgo, whenText } from "../lib/format";
import { errorText, useAsync } from "../lib/hooks";
import type { Comment, HistoryEntry, KeywordDetail, Linked } from "../types";

function LinkedList({ items, compact }: { items: Linked[]; compact?: boolean }) {
  return (
    <ul className={compact ? "flex flex-wrap gap-x-5 gap-y-2 text-sm" : "flex flex-col gap-2 text-sm"}>
      {items.map((k) => (
        <li key={k.id} className="flex items-center gap-2">
          <RefChip id={k.id} />
          {k.theme === null ? (
            <span className="text-muted">你看不到這個關鍵字</span>
          ) : (
            <Link to={`/keywords/${k.id}`} className="hover:text-brand-700 hover:underline dark:hover:text-brand-300">
              {k.theme}
            </Link>
          )}
        </li>
      ))}
    </ul>
  );
}

/** 一筆修改紀錄：展開後比對改之前和改之後。 */
function HistoryItem({ entry, after }: { entry: HistoryEntry; after: string }) {
  const [open, setOpen] = useState(false);
  const diff = useAsync(
    () =>
      open ? api.diff(entry.expression, after) : Promise.resolve(undefined),
    [open, entry.id, after],
  );
  return (
    <li className="px-4 py-3 sm:px-5">
      <button
        type="button"
        className="flex w-full items-center justify-between gap-3 text-left text-sm"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span>
          <span className="font-semibold">
            {entry.user_name ?? "已移除的帳號"}
          </span>
          <span className="text-muted"> 改了語法</span>
        </span>
        <span
          className="shrink-0 text-xs text-muted"
          title={dateTime(entry.created_at)}
        >
          {timeAgo(entry.created_at)}
        </span>
      </button>
      {open && (
        <div className="mt-2 rounded bg-zinc-50 px-3 py-2 dark:bg-zinc-950">
          {diff.error ? (
            <ErrorBanner message={diff.error} />
          ) : diff.data ? (
            <DiffView segments={diff.data.segments} />
          ) : (
            <Spinner />
          )}
        </div>
      )}
    </li>
  );
}

function Comments({ keywordId }: { keywordId: number }) {
  const toast = useToast();
  const { data, error, reload } = useAsync(
    () => api.comments(keywordId),
    [keywordId],
  );
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<{ id: number; body: string } | null>(
    null,
  );
  const [confirmation, ask] = useConfirm();

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await action();
      await reload();
    } catch (e) {
      toast(errorText(e), "error");
    } finally {
      setBusy(false);
    }
  };

  const add = () =>
    run(async () => {
      await api.addComment(keywordId, body.trim());
      setBody("");
    });
  const save = (comment: Comment) =>
    run(async () => {
      if (editing) await api.updateComment(comment.id, editing.body.trim());
      setEditing(null);
    });

  return (
    <section className="card">
      <h2 className="flex items-center gap-2 border-b border-zinc-100 px-4 py-3 text-sm font-semibold sm:px-5 dark:border-zinc-800">
        <MessageSquare className="size-4 text-muted" /> 留言
        {data ? `（${data.length}）` : ""}
      </h2>
      {error && (
        <div className="p-4">
          <ErrorBanner message={error} />
        </div>
      )}
      {data && data.length > 0 && (
        <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
          {data.map((c) => (
            <li key={c.id} className="px-4 py-3 text-sm sm:px-5">
              <div className="flex items-center justify-between gap-2">
                <p>
                  <span className="font-semibold">{c.user_name}</span>
                  <span
                    className="ml-2 text-xs text-muted"
                    title={dateTime(c.created_at)}
                  >
                    {timeAgo(c.created_at)}
                    {c.updated_at !== c.created_at && "（編輯過）"}
                  </span>
                </p>
                <span className="flex shrink-0">
                  {c.can_edit && (
                    <button
                      className="btn btn-ghost px-2 py-1"
                      title="編輯留言"
                      onClick={() => setEditing({ id: c.id, body: c.body })}
                    >
                      <Pencil className="size-4" />
                    </button>
                  )}
                  {c.can_delete && (
                    <button
                      className="btn btn-ghost px-2 py-1"
                      title="刪除留言"
                      disabled={busy}
                      onClick={() =>
                        ask({
                          title: "刪除留言",
                          body: (
                            <>
                              <p>
                                要刪掉 {c.user_name} 在 {dateTime(c.created_at)} 的這則留言嗎？刪了就拿不回來。
                              </p>
                              <blockquote className="quoted">{c.body}</blockquote>
                            </>
                          ),
                          confirm: "刪除留言",
                          run: async () => {
                            await api.deleteComment(c.id);
                            await reload();
                          },
                        })
                      }
                    >
                      <Trash2 className="size-4" />
                    </button>
                  )}
                </span>
              </div>
              {editing?.id === c.id ? (
                <div className="mt-2 flex flex-col gap-2">
                  <textarea
                    className="input min-h-20"
                    aria-label="編輯留言"
                    value={editing.body}
                    onChange={(e) =>
                      setEditing({ id: c.id, body: e.target.value })
                    }
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      className="btn btn-secondary"
                      onClick={() => setEditing(null)}
                    >
                      取消
                    </button>
                    <button
                      className="btn btn-primary"
                      disabled={busy || !editing.body.trim()}
                      onClick={() => void save(c)}
                    >
                      儲存
                    </button>
                  </div>
                </div>
              ) : (
                <p className="mt-1 whitespace-pre-wrap break-words text-zinc-700 dark:text-zinc-300">
                  {c.body}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
      <form
        className="flex flex-col gap-2 border-t border-zinc-100 p-4 sm:px-5 dark:border-zinc-800"
        onSubmit={(e) => {
          e.preventDefault();
          void add();
        }}
      >
        <textarea
          className="input min-h-20"
          aria-label="留言"
          placeholder="這個關鍵字用在哪裡、有什麼要注意的…"
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
        <button
          className="btn btn-secondary self-end"
          type="submit"
          disabled={busy || !body.trim()}
        >
          <Send className="size-4" /> 留言
        </button>
      </form>
      {confirmation}
    </section>
  );
}

function deleteQuestion(keyword: KeywordDetail, onDeleted: (count: number) => void): Question {
  const others = keyword.descendants.length;
  const blocked = keyword.cascade_blocked > 0;
  return {
    title: "刪除關鍵字",
    confirm: others > 0 && !blocked ? `連同 ${others} 個組合關鍵字一起刪除` : "刪除",
    run: async () => {
      const { deleted } = await api.deleteKeyword(keyword.id, others > 0);
      onDeleted(deleted);
    },
    body: blocked ? (
      <Notice tone="warn">
        「{keyword.theme}」現在不能刪除：有 {keyword.cascade_blocked} 個別人的組合關鍵字直接或間接用到它。
        請先請對方改掉，或請管理員處理。
      </Notice>
    ) : (
      <>
        <p>
          要刪掉「<strong>{keyword.theme}</strong>」嗎？修改紀錄和留言也會一起刪掉，刪了就拿不回來。
        </p>
        {others > 0 && (
          <div className="doomed">
            <p>這 {others} 個組合關鍵字直接或間接用到它，會一起被刪掉：</p>
            <LinkedList items={keyword.descendants} />
          </div>
        )}
      </>
    ),
  };
}

/** 停住的組合：說清楚為什麼不再更新，還有怎麼恢復。 */
function FrozenNotice({ keyword }: { keyword: KeywordDetail }) {
  const mine = useOptionalUser()?.id === keyword.owner.id;
  const owner = mine ? "你" : keyword.owner.display_name;
  const hidden = mine ? keyword.refs.filter((k) => k.theme === null).map((k) => `#${k.id}`) : [];
  return (
    <Notice tone="warn">
      <strong>這個組合停在先前的內容。</strong>
      {owner}現在看不到{hidden.length > 0 ? ` ${hidden.join("、")}` : "它引用的某個關鍵字"}
      （改成私人，或已經不在同一個群組），所以被引用的語法之後怎麼改，都不會更新到這裡。
      {mine && "重新看得到之後，打開編輯再儲存一次就會補上；也可以把看不到的編號從組合方式拿掉。"}
    </Notice>
  );
}

export function KeywordDetailPage() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const toast = useToast();
  const { data, setData, error, stale, reload } = useAsync(() => api.keyword(id), [id]);
  const history = useAsync(() => api.history(id), [id]);
  const [editing, setEditing] = useState(false);
  const [question, setQuestion] = useState<Question | null>(null);
  // 換到另一個關鍵字時，不把上一個的內容留在新的網址底下
  const keyword = stale ? undefined : data;

  if (!keyword) {
    return (
      <PageBody>
        {error && !stale ? (
          <>
            <ErrorBanner message={error} />
            <Link to="/keywords" className="btn btn-secondary mt-4">
              <ArrowLeft className="size-4" /> 回到語法庫
            </Link>
          </>
        ) : (
          <Loading />
        )}
      </PageBody>
    );
  }

  const toggleFavorite = async () => {
    try {
      const { favorite } = await api.setFavorite(keyword.id, !keyword.favorite);
      setData((k) => k && k.id === keyword.id ? { ...k, favorite } : k);
    } catch (e) {
      toast(errorText(e), "error");
    }
  };

  return (
    <PageBody>
      <Link
        to="/keywords"
        className="mb-3 inline-flex items-center gap-1 text-sm text-muted hover:text-brand-700 dark:hover:text-brand-300"
      >
        <ArrowLeft className="size-4" /> 語法庫
      </Link>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-2">
            {keyword.theme}
            <KeywordBadges keyword={keyword} />
            {keyword.frozen && <Badge tone="amber">停止更新</Badge>}
          </span>
        }
        subtitle={
          <>
            <span className="catalogue-number">典藏編號 #{keyword.id}</span>・{keyword.owner.display_name}・
            <span title={dateTime(keyword.updated_at)}>{whenText(keyword.updated_at, "更新")}</span>・
            {dateTime(keyword.created_at)} 建立
          </>
        }
        actions={
          <>
            <Link className="btn btn-secondary" to={`/inspect?keyword=${keyword.id}`}>
              <ListTree className="size-4" /> 拆解與試寫
            </Link>
            <FavoriteButton favorite={keyword.favorite} onToggle={() => void toggleFavorite()} withLabel />
            {keyword.can_edit && (
              <button className="btn btn-secondary" onClick={() => setEditing(true)}>
                <Pencil className="size-4" /> 編輯
              </button>
            )}
            {keyword.can_delete && (
              <button
                className="btn btn-danger-quiet"
                onClick={() =>
                  setQuestion(
                    deleteQuestion(keyword, (count) => {
                      toast(count > 1 ? `已刪除 ${count} 個關鍵字` : "已刪除");
                      navigate("/keywords");
                    }),
                  )
                }
              >
                <Trash2 className="size-4" /> 刪除
              </button>
            )}
          </>
        }
      />

      {error && (
        <div className="mb-4">
          <ErrorBanner message={`沒有更新到最新內容：${error}`} />
        </div>
      )}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-2">
          <section className="card flex flex-col gap-5 p-4 sm:p-5">
            <CopyBlock
              heading={<h2 className="text-sm font-semibold">關鍵字語法</h2>}
              text={keyword.expression}
              copyLabel="複製語法"
              actions={
                <Link className="btn btn-ghost px-2 py-1 text-xs" to={`/compare?keyword=${keyword.id}`}>
                  拿去比對
                </Link>
              }
            >
              <Expression value={keyword.expression} />
            </CopyBlock>
            <CopyBlock
              heading={<h2 className="text-sm font-semibold">送給搜尋引擎的 query_string</h2>}
              text={keyword.query_string}
              copyLabel="複製 query_string"
              copyClass="btn btn-primary"
            />
            {keyword.logic && (
              <div>
                <h2 className="mb-2 text-sm font-semibold">組合方式</h2>
                <div className="code-well mb-3">
                  <Expression value={keyword.logic} refs />
                </div>
                <LinkedList items={keyword.refs} compact />
                <div className="mt-3">
                  {keyword.frozen ? (
                    <FrozenNotice keyword={keyword} />
                  ) : (
                    <p className="hint">被引用的關鍵字改了語法，這個組合關鍵字會跟著更新。</p>
                  )}
                </div>
              </div>
            )}
          </section>

          <QueryAnatomy key={`${keyword.id}:${keyword.expression}`} clauses={keyword.clauses} />

          <Comments key={keyword.id} keywordId={keyword.id} />
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <section className="card p-4 sm:p-5" aria-labelledby="audience-title">
            <h2 id="audience-title" className="mb-2 text-sm font-semibold">
              誰看得到
            </h2>
            <KeywordAudience keyword={keyword} embedded={keyword.descendants.length} />
          </section>
          <section className="card p-4 sm:p-5">
            <h2 className="mb-2 text-sm font-semibold">標籤</h2>
            {keyword.tags.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {keyword.tags.map((t) => (
                  <TagLink key={t} tag={t} />
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted">沒有標籤</p>
            )}
            {keyword.dependents.length > 0 && (
              <>
                <h2 className="mt-5 mb-2 text-sm font-semibold">被這些組合關鍵字用到</h2>
                <LinkedList items={keyword.dependents} />
              </>
            )}
          </section>

          <section className="card">
            <h2 className="flex items-center gap-2 border-b border-zinc-100 px-4 py-3 text-sm font-semibold sm:px-5 dark:border-zinc-800">
              <History className="size-4 text-muted" /> 修改紀錄
            </h2>
            {history.error && (
              <div className="p-4">
                <ErrorBanner message={history.error} />
              </div>
            )}
            {!history.stale && history.data?.length === 0 && (
              <p className="px-4 py-4 text-sm text-muted sm:px-5">語法還沒被改過。</p>
            )}
            {!history.stale && history.data && history.data.length > 0 && (
              <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {history.data.map((entry, i, all) => (
                  // 紀錄存的是改之前的語法，新的在前面：改之後就是上一筆，或現在的語法
                  <HistoryItem key={entry.id} entry={entry} after={i === 0 ? keyword.expression : all[i - 1].expression} />
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      <KeywordEditor
        open={editing}
        keyword={keyword}
        onClose={() => setEditing(false)}
        onSaved={() => {
          setEditing(false);
          void reload();
          void history.reload();
        }}
      />
      <ConfirmDialog question={question} disabled={keyword.cascade_blocked > 0} onClose={() => setQuestion(null)} />
    </PageBody>
  );
}
