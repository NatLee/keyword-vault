import { Plus, Search } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { api } from "../api";
import { MAX_EXPRESSION_CHARS, MAX_THEME_CHARS, parseTags, VISIBILITY_HINT, VISIBILITY_LABEL } from "../lib/format";
import { errorText, useAsync, useDebounced } from "../lib/hooks";
import type { KeywordDetail, KeywordInput, Linked, Keyword, Visibility } from "../types";
import { EditorAudience } from "./Audience";
import { Expression } from "./Expression";
import { RefChip } from "./KeywordBits";
import { QueryAnatomy } from "./QueryAnatomy";
import { CheckResultView, useCheck, useLogicPreview } from "./SyntaxCheck";
import { Dialog, ErrorBanner, Notice, Spinner, useToast } from "./ui";

/** 由窄到寬 */
const VISIBILITIES: Visibility[] = ["private", "group", "public"];

/** 組合關鍵字：找關鍵字、點一下把編號放進組合方式游標所在的位置。 */
function LogicPicker({
  logic,
  onChange,
  refs,
  excludeId,
}: {
  logic: string;
  onChange: (logic: string) => void;
  /** 後端認出來的編號 */
  refs: Linked[];
  excludeId?: number;
}) {
  const [q, setQ] = useState("");
  const search = useDebounced(q, 250);
  const results = useAsync(() => api.keywords({ q: search, page_size: 8, sort: "updated" }), [search]);
  const input = useRef<HTMLInputElement>(null);
  const caret = useRef<number | null>(null);
  // 使用者最後選的位置；還沒點過輸入框就接在最後面
  const selection = useRef<[number, number] | null>(null);

  // 插入之後游標要停在剛放進去的內容後面；React 換了 value 會把游標丟到最後
  useLayoutEffect(() => {
    if (caret.current === null) return;
    input.current?.focus();
    input.current?.setSelectionRange(caret.current, caret.current);
    caret.current = null;
  }, [logic]);

  const insert = (text: string) => {
    const [start, end] = selection.current ?? [logic.length, logic.length];
    caret.current = start + text.length;
    selection.current = [caret.current, caret.current];
    onChange(logic.slice(0, start) + text + logic.slice(end));
  };

  return (
    <div>
      <label className="label" htmlFor="kw-logic">
        組合方式
      </label>
      <input
        id="kw-logic"
        ref={input}
        className="input font-mono"
        placeholder="(#3|#5)!#8"
        spellCheck={false}
        autoComplete="off"
        value={logic}
        onChange={(e) => onChange(e.target.value)}
        onSelect={(e) => (selection.current = [e.currentTarget.selectionStart ?? 0, e.currentTarget.selectionEnd ?? 0])}
      />
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {["&", "|", "!", "(", ")"].map((op) => (
          <button key={op} type="button" className="btn btn-secondary px-3 py-1 font-mono" onClick={() => insert(op)}>
            {op}
          </button>
        ))}
        <span className="hint mt-0 ml-1">用編號代表關鍵字，存檔時每個編號會換成（它的語法）。</span>
      </div>

      {refs.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm" aria-label="用到的關鍵字">
          {refs.map((k) => (
            <li key={k.id} className="flex items-center gap-2">
              <RefChip id={k.id} />
              <span className={k.theme === null ? "text-muted" : ""}>{k.theme ?? "找不到，或你看不到"}</span>
            </li>
          ))}
        </ul>
      )}

      <div className="picker mt-3">
        <label className="picker-search">
          <span className="visually-hidden">找關鍵字</span>
          <Search className="size-4" />
          <input placeholder="找要拿來組合的關鍵字…" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <ul className="max-h-44 overflow-y-auto">
          {results.error && <li className="px-3 py-2 text-sm text-rose-700 dark:text-rose-300">{results.error}</li>}
          {!results.data && !results.error && (
            <li className="flex items-center gap-2 px-3 py-2 text-sm text-muted">
              <Spinner /> 載入中…
            </li>
          )}
          {results.data?.items.length === 0 && <li className="px-3 py-2 text-sm text-muted">找不到關鍵字</li>}
          {results.data?.items
            .filter((k) => k.id !== excludeId)
            .map((k) => (
              <li key={k.id}>
                <button
                  type="button"
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-zinc-50 dark:hover:bg-zinc-800/60"
                  onClick={() => insert(`#${k.id}`)}
                  title={`把 #${k.id} 放進組合方式`}
                >
                  <span className="w-10 shrink-0 font-mono text-xs text-muted">#{k.id}</span>
                  <span className="min-w-0 flex-1 truncate">{k.theme}</span>
                  <span className="hidden max-w-[45%] truncate font-mono text-xs text-muted sm:block">{k.expression}</span>
                  <Plus className="size-4 shrink-0 text-brand-600 dark:text-brand-300" />
                </button>
              </li>
            ))}
        </ul>
      </div>
    </div>
  );
}

interface EditorProps {
  /** 有值是編輯：一般關鍵字改語法，組合關鍵字改組合方式，兩種不能互換 */
  keyword?: KeywordDetail;
  onClose: () => void;
  onSaved: (keyword: Keyword) => void;
}

/** 新增或編輯關鍵字。每次打開都是新的表單。 */
export function KeywordEditor({ open, ...props }: EditorProps & { open: boolean }) {
  return open ? <EditorForm {...props} /> : null;
}

function EditorForm({ keyword, onClose, onSaved }: EditorProps) {
  const toast = useToast();
  const [initial] = useState(() => ({
    theme: keyword?.theme ?? "",
    expression: keyword && !keyword.is_combination ? keyword.expression : "",
    logic: keyword?.logic ?? "",
    visibility: keyword?.visibility ?? ("private" as Visibility),
    tags: keyword?.tags.join(", ") ?? "",
  }));
  const [combination, setCombination] = useState(keyword?.is_combination ?? false);
  const [theme, setTheme] = useState(initial.theme);
  const [expression, setExpression] = useState(initial.expression);
  const [logic, setLogic] = useState(initial.logic);
  const [visibility, setVisibility] = useState<Visibility>(initial.visibility);
  const [tags, setTags] = useState(initial.tags);
  const [anatomyOpen, setAnatomyOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dirty = JSON.stringify({ theme, expression, logic, visibility, tags }) !== JSON.stringify(initial);
  // 停住的組合：組合方式沒動就不送，主題、標籤和分享範圍才改得了
  const keepsLogic = Boolean(keyword?.frozen) && logic.trim() === keyword?.logic;
  const plainCheck = useCheck(combination ? "" : expression);
  const logicCheck = useLogicPreview(combination && !keepsLogic ? logic : "", keyword?.id);
  const check = combination ? logicCheck : plainCheck;

  // 編號對應的主題不會因為多打一個字就變，等新結果的時候先留著
  const [refs, setRefs] = useState<Linked[]>(keyword?.refs ?? []);
  useEffect(() => {
    if (logicCheck.result) setRefs(logicCheck.result.refs);
  }, [logicCheck.result]);

  const length = Array.from(expression.trim()).length;
  const tooLong = !combination && length > MAX_EXPRESSION_CHARS;
  const canSave = theme.trim() !== "" && !busy && !tooLong && (keepsLogic || check.result?.valid === true);
  const expanded = keepsLogic ? keyword?.expression : logicCheck.result?.expression;
  const embedded = keyword?.descendants.length ?? 0;
  const narrowed = keyword !== undefined && VISIBILITIES.indexOf(visibility) < VISIBILITIES.indexOf(keyword.visibility);
  const hidden = keyword?.refs.filter((k) => k.theme === null) ?? [];

  const save = async () => {
    setBusy(true);
    setError(null);
    const input: KeywordInput = { theme: theme.trim(), visibility, tags: parseTags(tags) };
    if (!combination) input.expression = expression.trim();
    else if (!keepsLogic) input.logic = logic.trim();
    try {
      if (keyword) {
        const { keyword: saved, cascaded } = await api.updateKeyword(keyword.id, input);
        toast(cascaded > 0 ? `已儲存，另外更新了 ${cascaded} 個用到它的組合關鍵字` : "已儲存");
        onSaved(saved);
      } else {
        const saved = await api.createKeyword(input);
        toast(`已新增「${saved.theme}」`);
        onSaved(saved);
      }
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  };

  return (
    <Dialog
      open
      wide
      title={keyword ? "編輯關鍵字" : "新增關鍵字"}
      onClose={onClose}
      dirty={dirty}
      footer={
        <button type="button" className="btn btn-primary" disabled={!canSave} onClick={() => void save()}>
          {busy && <Spinner />}
          {keyword ? "儲存" : "新增"}
        </button>
      }
    >
      <div className="flex flex-col gap-4">
        {error && <ErrorBanner message={error} />}
        <div>
          <label className="label" htmlFor="kw-theme">
            主題
          </label>
          <input
            id="kw-theme"
            className="input"
            placeholder="例如：手搖飲、電動車"
            maxLength={MAX_THEME_CHARS}
            value={theme}
            onChange={(e) => setTheme(e.target.value)}
          />
        </div>

        {!keyword && (
          <div className="segmented is-wide" role="radiogroup" aria-label="種類">
            {[
              { value: false, label: "一般關鍵字", hint: "自己寫語法" },
              { value: true, label: "組合關鍵字", hint: "用現有的關鍵字組起來" },
            ].map((o) => (
              <button
                key={o.label}
                type="button"
                role="radio"
                aria-checked={combination === o.value}
                onClick={() => setCombination(o.value)}
              >
                {o.label}
                <span className="hidden text-xs font-normal text-muted sm:inline">{o.hint}</span>
              </button>
            ))}
          </div>
        )}

        {combination ? (
          <>
            {keyword?.frozen && (
              <Notice tone="warn">
                你現在看不到{hidden.length > 0 ? ` ${hidden.map((k) => `#${k.id}`).join("、")}` : "其中一個引用"}
                ，這個組合停在原來的內容。主題、標籤和分享範圍可以照常修改；要改組合方式，得先拿掉看不到的編號。
              </Notice>
            )}
            <LogicPicker logic={logic} onChange={setLogic} refs={refs} excludeId={keyword?.id} />
          </>
        ) : (
          <div>
            <label className="label" htmlFor="kw-expression">
              關鍵字語法
            </label>
            <textarea
              id="kw-expression"
              className="input expr min-h-28"
              placeholder="(珍珠奶茶|(珍珠 鮮奶 ~))&手搖!廣告"
              spellCheck={false}
              value={expression}
              onChange={(e) => setExpression(e.target.value)}
            />
            <p className="hint flex flex-wrap justify-between gap-x-4">
              <span>
                <code>&amp;</code> 而且、<code>|</code> 或、<code>!</code> 排除、<code>(a b ~5)</code> 片語 slop 設為 5（非字數）。
              </span>
              <span className={tooLong ? "font-semibold text-rose-700 dark:text-rose-300" : ""}>
                {length.toLocaleString()} / {MAX_EXPRESSION_CHARS.toLocaleString()} 字元
              </span>
            </p>
            {tooLong && <p className="check-line is-bad">一般關鍵字太長了，請縮短，或拆成幾個再組合起來。</p>}
          </div>
        )}

        <CheckResultView {...check} />
        {combination && expanded && (
          <div>
            <p className="label">{keepsLogic ? "目前的內容" : "展開之後"}</p>
            <div className="code-well">
              <Expression value={expanded} />
            </div>
          </div>
        )}
        {(check.result?.valid || (anatomyOpen && check.pending)) && (
          <details className="editor-anatomy" open={anatomyOpen} onToggle={(e) => setAnatomyOpen(e.currentTarget.open)}>
            <summary>拆開查看語法結構</summary>
            {check.result?.valid ? (
              <QueryAnatomy clauses={check.result.clauses} compact />
            ) : (
              <p className="flex items-center gap-2 py-4 text-sm text-muted">
                <Spinner /> 重新拆解…
              </p>
            )}
          </details>
        )}

        <fieldset>
          <legend className="label">分享範圍</legend>
          <div className="grid grid-cols-3 gap-2">
            {VISIBILITIES.map((v) => (
              <label key={v} className={`choice ${visibility === v ? "is-checked" : ""}`}>
                <input
                  type="radio"
                  name="kw-visibility"
                  className="visually-hidden"
                  checked={visibility === v}
                  onChange={() => setVisibility(v)}
                />
                <span className="block font-semibold">{VISIBILITY_LABEL[v]}</span>
                <span className="block text-xs text-muted">{VISIBILITY_HINT[v]}</span>
              </label>
            ))}
          </div>
          {visibility === "group" && (
            <div className="mt-3">
              <EditorAudience ownerId={keyword?.owner.id} />
            </div>
          )}
          {narrowed && embedded > 0 && (
            <div className="mt-3">
              <Notice tone="warn">
                有 {embedded} 個組合關鍵字用到它，裡面已經有這份語法的內容，改小分享範圍收不回來。
                擁有者看不到這份語法的組合會停在現在的內容，你之後的修改不會再流過去。
              </Notice>
            </div>
          )}
        </fieldset>

        <div>
          <label className="label" htmlFor="kw-tags">
            標籤
          </label>
          <input id="kw-tags" className="input" placeholder="飲料, 熱門" value={tags} onChange={(e) => setTags(e.target.value)} />
          <p className="hint">用逗號或空白分開，最多 10 個。</p>
        </div>
      </div>
    </Dialog>
  );
}
