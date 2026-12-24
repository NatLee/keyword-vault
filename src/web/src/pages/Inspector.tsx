import { ArrowRight, RotateCcw, Save, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { api } from "../api";
import { PageBody } from "../components/Layout";
import { InspectionControls, useInspection } from "../components/InspectionControls";
import { ChineseAnalysis } from "../components/ChineseAnalysis";
import { QueryAnatomy } from "../components/QueryAnatomy";
import { CheckResultView } from "../components/SyntaxCheck";
import { ErrorBanner, PageHeader, Spinner } from "../components/ui";
import { useDrafts, type InspectorDraft } from "../context";
import { MAX_EXPRESSION_CHARS, MAX_THEME_CHARS } from "../lib/format";
import { errorText, useAsync, useDebounced } from "../lib/hooks";
import type { CheckResult, Keyword } from "../types";

const INITIAL = "(茶|咖啡)&評價!(業配|廣告)";
const NAME_SUFFIX = " · 新版本";

export function Inspector() {
  const [params, setParams] = useSearchParams();
  const id = Number(params.get("keyword")) || null;
  const [search, setSearch] = useState("");
  const query = useDebounced(search, 250);
  const library = useAsync(
    () => api.keywords({ q: query, page_size: 8 }),
    [query],
  );
  const [source, setSource] = useState<Keyword | null>(null);
  const [expression, setExpression] = useState(INITIAL);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<number | null>(null);
  const [precise, setPrecise] = useState(true);
  const [slop, setSlop] = useState("");
  const [filter, setFilter] = useState("");
  const optionsValid = slop === "" || (/^\d+$/.test(slop) && Number(slop) <= 4294967295);
  const inspection = useInspection({expression, filter_expression:filter, precise, ...(slop === "" ? {} : {default_slop:Number(slop)})}, optionsValid);
  const artifact = inspection.result?.valid ? inspection.result.inspection : null;
  const result: CheckResult|null = artifact ? {valid:true, ...artifact.query, query_string:artifact.query_string} : inspection.result && !inspection.result.valid ? {valid:false,error:{...inspection.result.error,message:`${inspection.result.error.source === "filter" ? "篩選條件：" : ""}${inspection.result.error.message}`}} : null;
  const check = {...inspection, result};
  const draft = useRef(expression);
  draft.current = expression;
  const sourceId = useRef(id);
  sourceId.current = id;

  const drafts = useDrafts();
  const [restored, setRestored] = useState(false);
  const baseline = source?.expression ?? INITIAL;
  const dirty = !loading && (id === null || source !== null) && (expression !== baseline || Boolean(filter.trim()));
  // 離開這個起點（換語法、走到別頁）時，沒存的草稿先留著
  const unsaved = useRef<InspectorDraft | null>(null);
  unsaved.current = dirty && saved === null ? { expression, filter, name } : null;

  useEffect(() => {
    let active = true;
    const open = (start: InspectorDraft) => {
      const kept = drafts.get(id);
      setExpression((kept ?? start).expression);
      setFilter((kept ?? start).filter);
      setName((kept ?? start).name);
      setRestored(kept !== undefined);
      setLoading(false);
    };
    setFailure(null);
    setSaved(null);
    setSource(null);
    if (!id) {
      open({ expression: INITIAL, filter: "", name: "" });
    } else {
      setLoading(true);
      setExpression("");
      setFilter("");
      setRestored(false);
      api
        .keyword(id)
        .then((k) => {
          if (!active) return;
          setSource(k);
          const theme = Array.from(k.theme).slice(0, MAX_THEME_CHARS - NAME_SUFFIX.length).join("");
          open({ expression: k.expression, filter: "", name: theme + NAME_SUFFIX });
        })
        .catch((e) => {
          if (!active) return;
          setFailure(errorText(e));
          setLoading(false);
        });
    }
    return () => {
      active = false;
      if (unsaved.current) drafts.set(id, unsaved.current);
      else drafts.delete(id);
    };
  }, [id, drafts]);

  // 重新整理或關掉分頁會真的不見，先問一聲
  const warn = dirty && saved === null;
  useEffect(() => {
    if (!warn) return;
    const ask = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [warn]);

  const choose = (next: number | null) => {
    if (next !== id) setParams(next ? { keyword: String(next) } : {});
  };
  const length = Array.from(expression).length;
  const tooLong = length > MAX_EXPRESSION_CHARS;
  const save = async () => {
    if (
      !check.result?.valid ||
      check.pending ||
      busy ||
      !name.trim() ||
      tooLong
    )
      return;
    const submitted = expression,
      selectedId = id;
    setBusy(true);
    setFailure(null);
    try {
      const result = await api.createKeyword({
        theme: name.trim(),
        expression: submitted.trim(),
        visibility: "private",
        tags: source?.tags ?? [],
      });
      if (draft.current === submitted && sourceId.current === selectedId)
        setSaved(result.id);
    } catch (e) {
      setFailure(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <PageBody>
      <PageHeader title="語法解剖" subtitle="把語法拆開，看懂每一層。改寫的草稿不會動到原本的語法。" />
      <div className="inspection-workspace">
        <aside className="inspection-library" aria-label="選一個起點">
          <div className="inspection-section">
            <h2>1. 選一個起點</h2>
          </div>
          <label className="inspection-search">
            <Search className="size-4" />
            <input
              aria-label="搜尋已儲存語法"
              placeholder="找主題或語法…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <button className={`inspection-new ${id === null ? "selected" : ""}`} onClick={() => choose(null)}>
            ＋ 使用練習語法 <small>開啟一張乾淨的草稿</small>
          </button>
          {library.error && <ErrorBanner message={library.error} />}
          {library.loading && !library.data && <p className="inspection-empty">載入語法庫…</p>}
          {library.data?.items.length === 0 && <p className="inspection-empty">找不到符合的語法。</p>}
          <div className="inspection-saved">
            {library.data?.items.map((k) => (
              <button key={k.id} aria-pressed={id === k.id} onClick={() => choose(k.id)}>
                <strong>
                  <span>#{k.id}</span> {k.theme}
                </strong>
                <small>{k.expression}</small>
              </button>
            ))}
          </div>
          <p className="inspection-library-note">
            最多列出 8 筆，用搜尋縮小範圍。
            <Link to="/keywords">瀏覽完整語法庫 →</Link>
          </p>
        </aside>
        <div className="inspection-main">
          <div className="inspection-draft">
            <div className="inspection-section">
              <h2>2. 推敲草稿</h2>
              <span>{source ? `從 #${source.id} 載入` : "自由練習"}</span>
            </div>
            {loading ? (
              <p className="flex items-center gap-2 py-8">
                <Spinner /> 載入語法…
              </p>
            ) : (
              <>
                <label className="visually-hidden" htmlFor="inspection-expression">
                  草稿語法
                </label>
                <textarea
                  id="inspection-expression"
                  spellCheck={false}
                  value={expression}
                  onChange={(e) => {
                    setExpression(e.target.value);
                    setSaved(null);
                  }}
                  placeholder="(茶|咖啡)&評價!業配"
                />
                <div className="inspection-draft-footer">
                  <span>
                    {length.toLocaleString()} 字元 ·{" "}
                    {!dirty ? "與起點相同" : restored ? "已放回上次沒存的草稿" : "草稿已修改"}
                  </span>
                  <span className="flex flex-wrap items-center gap-1">
                    {source && (
                      <Link className="btn btn-ghost px-2 py-1 text-xs" to={`/keywords/${source.id}`}>
                        檢視原始語法與修改紀錄 <ArrowRight className="size-4" />
                      </Link>
                    )}
                    <button
                      className="btn btn-ghost px-2 py-1 text-xs"
                      onClick={() => {
                        setExpression(baseline);
                        setFilter("");
                        setRestored(false);
                        setSaved(null);
                      }}
                      disabled={!dirty || busy}
                    >
                      <RotateCcw className="size-4" /> 重設草稿
                    </button>
                  </span>
                </div>
              </>
            )}
            {source?.is_combination && (
              <p className="hint">載入的是組合展開後的語法；另存為一般語法，不會建立相依關係。</p>
            )}
            <div className="inspection-result">
              <CheckResultView {...check} />
              {!expression.trim() && !loading && <p className="hint">輸入語法，查看群組、排除條件與編譯結果。</p>}
            </div>
          </div>
          {failure && <ErrorBanner message={failure} />}
          <form
            className="inspection-save"
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
          >
            <div className="inspection-section">
              <h2>3. 留下好版本</h2>
              <span>存成自己的私人語法</span>
            </div>
            <div className="inspection-save-fields">
              <label className="visually-hidden" htmlFor="inspection-name">
                新語法名稱
              </label>
              <input
                id="inspection-name"
                className="input"
                maxLength={MAX_THEME_CHARS}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="新語法名稱，例如：飲料口碑 · 去除廣告"
              />
              <button
                type="submit"
                className="btn btn-primary"
                disabled={busy || loading || !check.result?.valid || check.pending || !name.trim() || tooLong}
              >
                {busy ? <Spinner /> : <Save className="size-4" />} 另存來源語法
              </button>
            </div>
            {tooLong ? (
              <p className="check-line is-bad">
                草稿可檢視較長的組合，但一般語法最多 {MAX_EXPRESSION_CHARS.toLocaleString()} 字元；請縮短後再儲存。
              </p>
            ) : (
              <p className="hint">只存草稿本身；下面的預覽設定和篩選條件不會存進去。</p>
            )}
            {saved && (
              <p role="status" className="inspection-success">
                私人語法已儲存。
                <Link to={`/keywords/${saved}`}>開啟新語法 →</Link>
              </p>
            )}
          </form>
          {check.result?.valid && <QueryAnatomy key={expression} clauses={check.result.clauses} />}
          {artifact?.filter && (
            <section aria-label="篩選條件結構">
              <h2 className="inspection-filter-title">篩選條件結構</h2>
              <QueryAnatomy key={filter} clauses={artifact.filter.clauses} />
            </section>
          )}
          <InspectionControls
            precise={precise}
            setPrecise={setPrecise}
            slop={slop}
            setSlop={setSlop}
            filter={filter}
            setFilter={setFilter}
            artifact={artifact}
            onApply={() => {
              if (!artifact?.filter || !artifact.filter_expression) return;
              setExpression(`(${artifact.filter_expression})&(${expression})`);
              setFilter("");
              setSaved(null);
            }}
          />
          <ChineseAnalysis expression={expression} precise={precise} enabled={Boolean(artifact)} />
        </div>
      </div>
    </PageBody>
  );
}
