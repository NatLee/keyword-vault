import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileUp,
  KeyRound,
  LayoutGrid,
  List,
  ListTree,
  MessageSquare,
  Plus,
  Search,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { api } from "../api";
import { Expression } from "../components/Expression";
import { ImportDialog } from "../components/ImportDialog";
import {
  FavoriteButton,
  KeywordBadges,
  TagLink,
} from "../components/KeywordBits";
import { KeywordEditor } from "../components/KeywordEditor";
import { PageBody } from "../components/Layout";
import {
  Empty,
  ErrorBanner,
  Loading,
  PageHeader,
  useToast,
} from "../components/ui";
import { dateTime, whenText } from "../lib/format";
import { errorText, useAsync, useDebounced } from "../lib/hooks";
import type { Keyword, Kind, ListFilter, Scope, Sort, Visibility } from "../types";

const PAGE_SIZE = 20;

const SCOPES: { value: Scope; label: string }[] = [
  { value: "all", label: "全部" },
  { value: "mine", label: "我的" },
  { value: "shared", label: "別人分享的" },
  { value: "favorites", label: "收藏" },
];

function oneOf<T extends string>(
  value: string | null,
  allowed: readonly T[],
  fallback: T,
): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

/** 篩選條件放在網址裡，重新整理或把網址貼給別人都會看到同一份清單。 */
function useFilter() {
  const [params, setParams] = useSearchParams();
  const filter = {
    q: params.get("q") ?? "",
    tag: params.get("tag") ?? "",
    scope: oneOf<Scope>(
      params.get("scope"),
      ["all", "mine", "shared", "favorites"],
      "all",
    ),
    kind: oneOf<Kind | "">(params.get("kind"), ["plain", "combination"], ""),
    visibility: oneOf<Visibility | "">(params.get("visibility"), ["private", "group", "public"], ""),
    sort: oneOf<Sort>(
      params.get("sort"),
      ["updated", "created", "theme"],
      "updated",
    ),
    page: Math.max(1, Number(params.get("page")) || 1),
  };
  const update = (changes: Partial<typeof filter>) => {
    const next = { ...filter, page: 1, ...changes };
    const out = new URLSearchParams();
    if (next.q) out.set("q", next.q);
    if (next.tag) out.set("tag", next.tag);
    if (next.scope !== "all") out.set("scope", next.scope);
    if (next.kind) out.set("kind", next.kind);
    if (next.visibility) out.set("visibility", next.visibility);
    if (next.sort !== "updated") out.set("sort", next.sort);
    if (next.page > 1) out.set("page", String(next.page));
    setParams(out, { replace: true });
  };
  return [filter, update] as const;
}

const NO_FILTER = { q: "", tag: "", scope: "all", kind: "", visibility: "" } as const;

type View = "cards" | "index";
const VIEW_KEY = "kv.library.view";

/** 檢視方式記在瀏覽器裡，下次打開還是同一種。 */
function useView() {
  const [view, setView] = useState<View>(() => {
    try {
      return localStorage.getItem(VIEW_KEY) === "index" ? "index" : "cards";
    } catch {
      return "cards";
    }
  });
  const choose = (next: View) => {
    setView(next);
    try {
      localStorage.setItem(VIEW_KEY, next);
    } catch {
      // 存不了就只在這次生效
    }
  };
  return [view, choose] as const;
}

function KeywordRow({ keyword, onFavorite }: { keyword: Keyword; onFavorite: () => void }) {
  return (
    <li className={`keyword-record ${keyword.is_combination ? "is-combination" : ""}`}>
      <span className="record-index">#{keyword.id}</span>
      <Link to={`/keywords/${keyword.id}`} className="record-title">
        {keyword.theme}
      </Link>
      <FavoriteButton favorite={keyword.favorite} onToggle={onFavorite} />
      <Link to={`/keywords/${keyword.id}`} className="record-expression" tabIndex={-1}>
        <Expression value={keyword.expression} clamp />
      </Link>
      <div className="record-chips">
        <KeywordBadges keyword={keyword} />
        {keyword.tags.map((t) => (
          <TagLink key={t} tag={t} />
        ))}
      </div>
      <p className="record-meta">
        <span>{keyword.owner.display_name}</span>
        <span title={dateTime(keyword.updated_at)}>{whenText(keyword.updated_at, "更新")}</span>
        {keyword.comment_count > 0 && (
          <span className="inline-flex items-center gap-1" title={`${keyword.comment_count} 則留言`}>
            <MessageSquare className="size-4" /> {keyword.comment_count}
          </span>
        )}
      </p>
      <Link className="record-draft" to={`/inspect?keyword=${keyword.id}`} aria-label={`拆解與試寫：${keyword.theme}`}>
        <ListTree className="size-4" />
        <span>拆解與試寫</span>
      </Link>
    </li>
  );
}

export function Keywords() {
  const toast = useToast();
  const navigate = useNavigate();
  const [filter, update] = useFilter();
  const [search, setSearch] = useState(filter.q);
  const debounced = useDebounced(search, 300);
  const [creating, setCreating] = useState(false);
  const [importing, setImporting] = useState(false);
  const [view, setView] = useView();

  // 搜尋框停下來之後才寫進網址
  const written = useRef(filter.q);
  useEffect(() => {
    if (debounced === filter.q) return;
    written.current = debounced;
    update({ q: debounced });
    // 只在輸入變了的時候同步
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);
  // 網址從別的地方變了（點標籤、點導覽、清除篩選）：搜尋框跟著變
  useEffect(() => {
    if (filter.q === written.current) return;
    written.current = filter.q;
    setSearch(filter.q);
  }, [filter.q]);

  const query: ListFilter = {
    q: filter.q,
    tag: filter.tag,
    scope: filter.scope,
    kind: filter.kind || undefined,
    visibility: filter.visibility || undefined,
    sort: filter.sort,
  };
  const { data, setData, error, stale, reload } = useAsync(
    () => api.keywords({ ...query, page: filter.page, page_size: PAGE_SIZE }),
    [filter.q, filter.tag, filter.scope, filter.kind, filter.visibility, filter.sort, filter.page],
  );
  const tags = useAsync(() => api.tags(), []);

  const toggleFavorite = async (keyword: Keyword) => {
    try {
      const { favorite } = await api.setFavorite(keyword.id, !keyword.favorite);
      setData((page) => page && { ...page, items: page.items.map((k) => (k.id === keyword.id ? { ...k, favorite } : k)) });
    } catch (e) {
      toast(errorText(e), "error");
    }
  };

  const pages = data ? Math.max(1, Math.ceil(data.total / data.page_size)) : 1;
  // 網址上的頁碼超過最後一頁（篩選變少、關鍵字被刪掉）：回到最後一頁
  const beyond = !stale && data !== undefined && filter.page > pages;
  useEffect(() => {
    if (beyond) update({ page: pages });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [beyond]);

  const filtered = Boolean(filter.q || filter.tag || filter.kind || filter.visibility || filter.scope !== "all");
  const clearAll = () => update(NO_FILTER);

  return (
    <PageBody>
      <PageHeader
        title="語法庫"
        subtitle="每份語法一張索引卡"
        actions={
          <>
            <button className="btn btn-secondary is-compact" onClick={() => setImporting(true)}>
              <FileUp className="size-4" /> <span>匯入</span>
            </button>
            <a className="btn btn-secondary is-compact" href={api.exportUrl(query)} download>
              <Download className="size-4" /> <span>匯出 CSV</span>
            </a>
            <button className="btn btn-primary" onClick={() => setCreating(true)}>
              <Plus className="size-4" /> 新增關鍵字
            </button>
          </>
        }
      />

      <div className="library-filters">
        <label className="search-field">
          <span className="visually-hidden">搜尋</span>
          <Search className="size-4" />
          <input
            className="input"
            placeholder="搜尋主題或語法裡的字…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <div className="library-selects">
          <select
            className="input"
            aria-label="種類"
            value={filter.kind}
            onChange={(e) => update({ kind: e.target.value as Kind | "" })}
          >
            <option value="">所有種類</option>
            <option value="plain">一般關鍵字</option>
            <option value="combination">組合關鍵字</option>
          </select>
          <select
            className="input"
            aria-label="分享範圍"
            value={filter.visibility}
            onChange={(e) => update({ visibility: e.target.value as Visibility | "" })}
          >
            <option value="">所有分享範圍</option>
            <option value="private">私人</option>
            <option value="group">群組</option>
            <option value="public">公開</option>
          </select>
          <select className="input" aria-label="排序" value={filter.sort} onChange={(e) => update({ sort: e.target.value as Sort })}>
            <option value="updated">最近更新</option>
            <option value="created">最近新增</option>
            <option value="theme">依主題排序</option>
          </select>
        </div>
        <div className="segmented" role="radiogroup" aria-label="範圍">
          {SCOPES.map((s) => (
            <button key={s.value} role="radio" aria-checked={filter.scope === s.value} onClick={() => update({ scope: s.value })}>
              {s.label}
            </button>
          ))}
        </div>
        <div className="archive-view segmented" role="group" aria-label="檢視方式">
          <button aria-pressed={view === "cards"} onClick={() => setView("cards")}>
            <LayoutGrid className="size-4" /> 索引卡
          </button>
          <button aria-pressed={view === "index"} onClick={() => setView("index")}>
            <List className="size-4" /> 清單
          </button>
        </div>
      </div>

      <div className="catalogue-layout">
        <aside className="subject-index">
          <div className="subject-index-title">
            <h2>主題分冊</h2>
            <small>一個標籤就是一冊</small>
          </div>
          <button className={!filter.tag ? "active" : ""} onClick={() => update({ tag: "" })} aria-pressed={!filter.tag}>
            <span>所有主題</span>
          </button>
          {tags.data?.map((t) => (
            <button
              key={t.name}
              className={filter.tag === t.name ? "active" : ""}
              aria-pressed={filter.tag === t.name}
              onClick={() => update({ tag: filter.tag === t.name ? "" : t.name })}
            >
              <span>{t.name}</span>
              <b>{t.count}</b>
            </button>
          ))}
          {tags.error && <p className="hint p-3">{tags.error}</p>}
        </aside>
        <div className="catalogue-results">
          {filter.tag && (
            <div className="catalogue-selected">
              <span>
                目前分冊：<strong>{filter.tag}</strong>
              </span>
              <button onClick={() => update({ tag: "" })} aria-label="清除主題篩選">
                <X className="size-4" /> 清除
              </button>
            </div>
          )}
          {error && <ErrorBanner message={error} />}
          {!data && !error && <Loading />}
          {data && (
            <section className={`catalogue ${view === "cards" ? "card-view" : "list-view"}`} aria-busy={stale}>
              <div className="library-caption" role="status">
                <span>{stale ? "更新中…" : `${filtered ? "符合條件的有" : "全部館藏"} ${data.total.toLocaleString()} 個語法`}</span>
                {filtered && (
                  <button type="button" onClick={clearAll}>
                    清除全部篩選
                  </button>
                )}
              </div>
              {data.items.length === 0 ? (
                !beyond && (
                  <Empty icon={KeyRound} title={filtered ? "沒有符合條件的關鍵字" : "還沒有關鍵字"}>
                    {filtered ? "換個搜尋的字，或清除篩選條件再看看。" : "按「新增關鍵字」寫第一個，或從 CSV 匯入。"}
                  </Empty>
                )
              ) : (
                <ul className="catalogue-records">
                  {data.items.map((k) => (
                    <KeywordRow key={k.id} keyword={k} onFavorite={() => void toggleFavorite(k)} />
                  ))}
                </ul>
              )}
              {pages > 1 && (
                <nav className="library-pages" aria-label="分頁">
                  <button
                    className="btn btn-secondary px-2"
                    disabled={filter.page <= 1}
                    onClick={() => update({ page: filter.page - 1 })}
                    aria-label="上一頁"
                  >
                    <ChevronLeft className="size-4" />
                  </button>
                  <span>
                    第 {Math.min(filter.page, pages)} 頁，共 {pages} 頁
                  </span>
                  <button
                    className="btn btn-secondary px-2"
                    disabled={filter.page >= pages}
                    onClick={() => update({ page: filter.page + 1 })}
                    aria-label="下一頁"
                  >
                    <ChevronRight className="size-4" />
                  </button>
                </nav>
              )}
            </section>
          )}
        </div>
      </div>
      <KeywordEditor
        open={creating}
        onClose={() => setCreating(false)}
        onSaved={(k) => {
          setCreating(false);
          navigate(`/keywords/${k.id}`);
        }}
      />
      <ImportDialog
        open={importing}
        onClose={() => setImporting(false)}
        onImported={() => {
          setImporting(false);
          void reload();
          void tags.reload();
        }}
      />
    </PageBody>
  );
}
