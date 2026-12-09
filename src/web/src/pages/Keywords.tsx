import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Download,
  FileUp,
  KeyRound,
  LayoutGrid,
  List,
  MessageSquare,
  Plus,
  Search,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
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
import { timeAgo } from "../lib/format";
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

function KeywordRow({
  keyword,
  onFavorite,
}: {
  keyword: Keyword;
  onFavorite: () => void;
}) {
  return (
    <li
      className={`keyword-record ${keyword.is_combination ? "is-combination" : ""} flex gap-3 px-4 py-4 sm:px-5`}
    >
      <span className="record-index" aria-hidden="true">
        {String(keyword.id).padStart(3, "0")}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={`/keywords/${keyword.id}`}
            className="record-title font-semibold hover:text-brand-700 dark:hover:text-brand-300"
          >
            {keyword.theme}
          </Link>
          <KeywordBadges keyword={keyword} />
          {keyword.tags.map((t) => (
            <TagLink key={t} tag={t} />
          ))}
        </div>
        <Link
          to={`/keywords/${keyword.id}`}
          className="record-expression mt-2 block text-zinc-700 dark:text-zinc-200"
          tabIndex={-1}
        >
          <Expression value={keyword.expression} clamp />
        </Link>
        <p className="mt-2 flex flex-wrap items-center gap-x-3 text-xs text-zinc-500 dark:text-zinc-400">
          <span className="font-mono">#{keyword.id}</span>
          <span>{keyword.owner.display_name}</span>
          <span>{timeAgo(keyword.updated_at)}更新</span>
          {keyword.comment_count > 0 && (
            <span className="inline-flex items-center gap-1">
              <MessageSquare className="size-4" /> {keyword.comment_count}
            </span>
          )}
        </p>
      </div>
      <div className="record-actions shrink-0">
        <Link
          className="record-draft"
          to={`/inspect?keyword=${keyword.id}`}
          aria-label={`拆解與試寫：${keyword.theme}`}
        >
          <ArrowUpRight className="size-4" />
          <span>拆解與試寫</span>
        </Link>
        <FavoriteButton favorite={keyword.favorite} onToggle={onFavorite} />
      </div>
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
  const [view, setView] = useState<"cards" | "index">("cards");

  // 搜尋框停下來之後才寫進網址
  useEffect(() => {
    if (debounced !== filter.q) update({ q: debounced });
    // 只在輸入變了的時候同步
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const query: ListFilter = {
    q: filter.q,
    tag: filter.tag,
    scope: filter.scope,
    kind: filter.kind || undefined,
    visibility: filter.visibility || undefined,
    sort: filter.sort,
  };
  const { data, setData, error, loading, reload } = useAsync(
    () => api.keywords({ ...query, page: filter.page, page_size: PAGE_SIZE }),
    [filter.q, filter.tag, filter.scope, filter.kind, filter.visibility, filter.sort, filter.page],
  );
  const tags = useAsync(() => api.tags(), []);

  const toggleFavorite = async (keyword: Keyword) => {
    try {
      const { favorite } = await api.setFavorite(keyword.id, !keyword.favorite);
      setData(
        (page) =>
          page && {
            ...page,
            items: page.items.map((k) =>
              k.id === keyword.id ? { ...k, favorite } : k,
            ),
          },
      );
    } catch (e) {
      toast(errorText(e), "error");
    }
  };

  const pages = data ? Math.max(1, Math.ceil(data.total / data.page_size)) : 1;
  const filtered = Boolean(
    filter.q || filter.tag || filter.kind || filter.visibility || filter.scope !== "all",
  );

  return (
    <PageBody>
      <PageHeader
        title="語法庫"
        subtitle="一份語法，一張索引卡。從主題分冊裡，找到值得重用的知識。"
        actions={
          <>
            <button
              className="btn btn-secondary"
              onClick={() => setImporting(true)}
            >
              <FileUp className="size-4" /> 匯入
            </button>
            <a
              className="btn btn-secondary"
              href={api.exportUrl(query)}
              download
            >
              <Download className="size-4" /> 匯出 CSV
            </a>
            <button
              className="btn btn-primary"
              onClick={() => setCreating(true)}
            >
              <Plus className="size-4" /> 新增關鍵字
            </button>
          </>
        }
      />

      <div className="library-filters mb-6 flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative min-w-52 flex-1">
            <span className="visually-hidden">搜尋</span>
            <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-zinc-400" />
            <input
              className="input pl-9"
              placeholder="搜尋主題或語法裡的字…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <select
            className="input w-auto"
            aria-label="種類"
            value={filter.kind}
            onChange={(e) => update({ kind: e.target.value as Kind | "" })}
          >
            <option value="">所有種類</option>
            <option value="plain">一般關鍵字</option>
            <option value="combination">組合關鍵字</option>
          </select>
          <select
            className="input w-auto"
            aria-label="分享範圍"
            value={filter.visibility}
            onChange={(e) => update({ visibility: e.target.value as Visibility | "" })}
          >
            <option value="">所有分享範圍</option>
            <option value="private">私人</option>
            <option value="group">群組</option>
            <option value="public">公開</option>
          </select>
          <select
            className="input w-auto"
            aria-label="排序"
            value={filter.sort}
            onChange={(e) => update({ sort: e.target.value as Sort })}
          >
            <option value="updated">最近更新</option>
            <option value="created">最近新增</option>
            <option value="theme">主題</option>
          </select>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <div
            className="segmented"
            role="tablist"
            aria-label="範圍"
          >
            {SCOPES.map((s) => (
              <button
                key={s.value}
                role="tab"
                aria-selected={filter.scope === s.value}
                onClick={() => update({ scope: s.value })}
              >
                {s.label}
              </button>
            ))}
          </div>
          <div className="archive-view segmented" role="group" aria-label="檢視方式">
            <button
              aria-pressed={view === "cards"}
              onClick={() => setView("cards")}
            >
              <LayoutGrid className="size-4" /> 索引卡
            </button>
            <button
              aria-pressed={view === "index"}
              onClick={() => setView("index")}
            >
              <List className="size-4" /> 清單
            </button>
          </div>
        </div>
      </div>

      <div className="catalogue-layout">
        <aside className="subject-index">
          <div className="subject-index-title">
            <h2>主題分冊</h2>
            <small>依你可讀取的語法編目</small>
          </div>
          <button
            className={!filter.tag ? "active" : ""}
            onClick={() => update({ tag: "" })}
            aria-pressed={!filter.tag}
          >
            <span>所有主題</span>
            <span>↗</span>
          </button>
          {tags.data?.map((t, index) => (
            <button
              key={t.name}
              className={filter.tag === t.name ? "active" : ""}
              aria-pressed={filter.tag === t.name}
              onClick={() =>
                update({ tag: filter.tag === t.name ? "" : t.name })
              }
            >
              <small>{String(index + 1).padStart(2, "0")}</small>
              <span>{t.name}</span>
              <b>{t.count}</b>
            </button>
          ))}
          {tags.error && <p className="hint p-3">{tags.error}</p>}
          <div className="subject-index-foot">
            同一份語法可收錄於多個分冊。
            <Link to="/inspect">開啟語法推敲桌 ↗</Link>
          </div>
        </aside>
        <div className="catalogue-results">
          {filter.tag && (
            <div className="catalogue-selected">
              <span>
                目前分冊：<strong>{filter.tag}</strong>
              </span>
              <button
                onClick={() => update({ tag: "" })}
                aria-label="清除主題篩選"
              >
                <X className="size-3" /> 清除
              </button>
            </div>
          )}
          {error && <ErrorBanner message={error} />}
          {loading && !data && <Loading />}
          {data && (
            <section
              className={`catalogue ${view === "cards" ? "card-view" : "list-view"} ${loading ? "opacity-70" : ""}`}
            >
              <div className="library-caption">
                <span>{filter.tag ? `分冊：${filter.tag}` : "全部館藏"}</span>
                <span>
                  {data.total.toLocaleString()} 個語法 /{" "}
                  {filter.sort === "theme"
                    ? "依主題"
                    : filter.sort === "created"
                      ? "最近新增"
                      : "最近更新"}
                </span>
              </div>
              {data.items.length === 0 ? (
                <Empty
                  icon={KeyRound}
                  title={filtered ? "沒有符合條件的關鍵字" : "還沒有關鍵字"}
                >
                  {filtered
                    ? "換個搜尋的字，或把篩選條件拿掉。"
                    : "按右上角的「新增關鍵字」寫第一個，或從 CSV 匯入。"}
                </Empty>
              ) : (
                <ul className="catalogue-records">
                  {data.items.map((k) => (
                    <KeywordRow
                      key={k.id}
                      keyword={k}
                      onFavorite={() => void toggleFavorite(k)}
                    />
                  ))}
                </ul>
              )}
              <div className="flex items-center justify-between border-t border-zinc-100 px-4 py-3 text-sm text-zinc-500 sm:px-5 dark:border-zinc-800 dark:text-zinc-400">
                <span>共 {data.total.toLocaleString()} 個</span>
                {pages > 1 && (
                  <span className="flex items-center gap-1">
                    <button
                      className="btn btn-ghost px-2"
                      disabled={filter.page <= 1}
                      onClick={() => update({ page: filter.page - 1 })}
                      aria-label="上一頁"
                    >
                      <ChevronLeft className="size-4" />
                    </button>
                    <span className="tabular-nums">
                      {filter.page} / {pages}
                    </span>
                    <button
                      className="btn btn-ghost px-2"
                      disabled={filter.page >= pages}
                      onClick={() => update({ page: filter.page + 1 })}
                      aria-label="下一頁"
                    >
                      <ChevronRight className="size-4" />
                    </button>
                  </span>
                )}
              </div>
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
