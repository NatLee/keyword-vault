import { ArrowUpRight, ListTree, Plus, Search, Shuffle } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { api } from "../api";
import { CopyButton, Expression } from "../components/Expression";
import { KeywordBadges } from "../components/KeywordBits";
import { KeywordEditor } from "../components/KeywordEditor";
import { PageBody } from "../components/Layout";
import { ErrorBanner, Loading, PageHeader, useToast } from "../components/ui";
import { dateTime, whenText } from "../lib/format";
import { errorText, useAsync } from "../lib/hooks";
import type { Keyword, Stats } from "../types";

function ReadingCard({ initial }: { initial: Keyword | null }) {
  const toast = useToast();
  const [keyword, setKeyword] = useState(initial);
  const [busy, setBusy] = useState(false);
  const shuffle = async () => {
    setBusy(true);
    try {
      const next = await api.randomKeyword();
      if (next) setKeyword(next);
    } catch (e) {
      toast(errorText(e), "error");
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="reading-card">
      <div className="archive-section-label">
        <h2>隨手翻閱</h2>
        <button className="btn btn-ghost px-2 py-1 text-xs" disabled={busy} onClick={() => void shuffle()}>
          <Shuffle className="size-4" /> 換一個
        </button>
      </div>
      {keyword ? (
        <>
          <Link className="reading-title" to={`/keywords/${keyword.id}`}>
            {keyword.theme}
          </Link>
          <div className="reading-meta">
            <span className="catalogue-number">#{keyword.id}</span>
            <KeywordBadges keyword={keyword} />
            <span>{keyword.owner.display_name} 典藏</span>
          </div>
          <div className="code-well">
            <Expression value={keyword.expression} />
          </div>
          <div className="reading-footer">
            <CopyButton text={keyword.expression} label="複製語法" />
            <Link className="btn btn-ghost px-2 py-1 text-xs" to={`/inspect?keyword=${keyword.id}`}>
              <ListTree className="size-4" /> 拆解與試寫
            </Link>
          </div>
        </>
      ) : (
        <p className="hint">把語法設為群組或公開，就能在這裡翻閱。</p>
      )}
    </section>
  );
}

/** 檔案櫃：四個抽屜就是語法庫的四個入口。 */
function Cabinet({ stats }: { stats: Stats }) {
  const drawers = [
    { label: "全部館藏", value: stats.total, to: "/keywords", note: "你讀得到的語法" },
    { label: "我的手稿", value: stats.mine, to: "/keywords?scope=mine", note: `私人 ${stats.mine_private}・分享 ${stats.mine_shared}` },
    { label: "組合索引", value: stats.combinations, to: "/keywords?kind=combination", note: "用編號組起來的" },
    { label: "書籤收藏", value: stats.favorites, to: "/keywords?scope=favorites", note: "你加了星號的" },
  ];
  return (
    <section className="cabinet-inventory" aria-label="藏書目錄">
      {drawers.map((d) => (
        <Link key={d.label} to={d.to} className="cabinet-drawer">
          <span className="drawer-label">
            <strong>{d.label}</strong>
            <span>{d.note}</span>
          </span>
          <b>{d.value.toLocaleString()}</b>
          <span className="drawer-pull" aria-hidden="true" />
        </Link>
      ))}
    </section>
  );
}

function Recent({ items }: { items: Keyword[] }) {
  return (
    <section className="accession-book">
      <div className="archive-section-label">
        <h2>最近修訂</h2>
        <Link to="/keywords">翻閱全部語法 →</Link>
      </div>
      {items.map((k) => (
        <Link className="accession-entry" to={`/keywords/${k.id}`} key={k.id}>
          <span className="accession-id">#{k.id}</span>
          <span className="min-w-0">
            <strong>{k.theme}</strong>
            <code>{k.is_combination ? k.logic : k.expression}</code>
          </span>
          <span className="accession-meta">
            {k.owner.display_name}
            <small title={dateTime(k.updated_at)}>{whenText(k.updated_at, "更新")}</small>
          </span>
        </Link>
      ))}
      {items.length === 0 && <p className="px-5 pb-5 text-sm text-muted">新增第一份語法，開始建立你的典藏。</p>}
    </section>
  );
}

export function Dashboard() {
  const navigate = useNavigate();
  const { data, error } = useAsync(() => api.stats(), []);
  const tags = useAsync(() => api.tags(), []);
  const [creating, setCreating] = useState(false);
  const [search, setSearch] = useState("");
  return (
    <PageBody>
      <PageHeader
        title="語法工作台"
        subtitle="值得留下的語法，都有自己的位置。"
        actions={
          <button className="btn btn-primary" onClick={() => setCreating(true)}>
            <Plus className="size-4" /> 新增關鍵字
          </button>
        }
      />
      <form
        className="desk-search"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          const q = search.trim();
          navigate(q ? `/keywords?q=${encodeURIComponent(q)}` : "/keywords");
        }}
      >
        <label className="search-field">
          <span className="visually-hidden">搜尋語法庫</span>
          <Search className="size-4" />
          <input
            className="input"
            placeholder="搜尋主題或語法裡的字…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <button className="btn btn-secondary">搜尋</button>
      </form>
      {error && <ErrorBanner message={error} />}
      {!data && !error && <Loading />}
      {data && (
        <div className="archive-desk">
          <Recent items={data.recent} />
          <Cabinet stats={data} />
        </div>
      )}
      <section className="collection-section">
        <div className="archive-section-label">
          <h2>主題分冊</h2>
          <Link to="/keywords">完整索引 →</Link>
        </div>
        {tags.error && <ErrorBanner message={tags.error} />}
        <div className="collection-folders">
          {tags.data?.slice(0, 6).map((tag) => (
            <Link key={tag.name} to={`/keywords?tag=${encodeURIComponent(tag.name)}`} className="collection-folder">
              <strong>{tag.name}</strong>
              <span>{tag.count} 份語法</span>
            </Link>
          ))}
        </div>
        {tags.data?.length === 0 && <p className="hint">替語法加入標籤，主題分冊就會出現在這裡。</p>}
      </section>
      <div className="archive-desk">
        {data && <ReadingCard initial={data.today} />}
        <Link to="/inspect" className="archive-workshop">
          <span className="workshop-mark" aria-hidden="true">
            ( &amp; )
          </span>
          <span>
            <strong>好語法，經得起拆開來看。</strong>
            <span>到「語法解剖」載入館藏、看懂結構、改寫草稿，再另存成自己的私人副本。</span>
          </span>
          <ArrowUpRight className="size-5" />
        </Link>
      </div>
      <KeywordEditor
        open={creating}
        onClose={() => setCreating(false)}
        onSaved={(k) => {
          setCreating(false);
          navigate(`/keywords/${k.id}`);
        }}
      />
    </PageBody>
  );
}
