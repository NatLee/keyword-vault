import { ArrowLeftRight, Equal, GitCompareArrows } from "lucide-react";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { api } from "../api";
import { DiffView } from "../components/Expression";
import { PageBody } from "../components/Layout";
import { CheckResultView, useCheck } from "../components/SyntaxCheck";
import { Empty, ErrorBanner, Loading, PageHeader } from "../components/ui";
import { errorText, useDebounced } from "../lib/hooks";
import type { DiffResult } from "../types";

function Side({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  const check = useCheck(value);
  return (
    <div className="card flex flex-col gap-3 p-4">
      <div>
        <label className="label" htmlFor={id}>
          {label}
        </label>
        <textarea
          id={id}
          className="input expr min-h-36"
          spellCheck={false}
          placeholder="貼上關鍵字語法"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      </div>
      <CheckResultView {...check} />
    </div>
  );
}

/** 比對兩段語法哪裡不一樣。`?a=…&b=…` 可以預先帶入，`?keyword=3` 會把那份語法放在左邊。 */
export function Compare() {
  const [params] = useSearchParams();
  const keywordId = Number(params.get("keyword")) || null;
  const [a, setA] = useState(params.get("a") ?? "");
  const [b, setB] = useState(params.get("b") ?? "");
  const [loadError, setLoadError] = useState<string | null>(null);
  const pair = `${a}\u0000${b}`;
  const debounced = useDebounced(pair, 250);
  const [settled, setSettled] = useState<{ pair: string; diff: DiffResult | null; error: string | null } | null>(null);

  useEffect(() => {
    if (!keywordId) return;
    let stale = false;
    setLoadError(null);
    api
      .keyword(keywordId)
      .then((k) => !stale && setA(k.expression))
      .catch((e) => !stale && setLoadError(errorText(e)));
    return () => {
      stale = true;
    };
  }, [keywordId]);

  const ready = a.trim() !== "" && b.trim() !== "";
  useEffect(() => {
    const [left, right] = debounced.split("\u0000");
    if (!left.trim() || !right.trim()) return;
    let stale = false;
    api
      .diff(left, right)
      .then((diff) => !stale && setSettled({ pair: debounced, diff, error: null }))
      .catch((e) => !stale && setSettled({ pair: debounced, diff: null, error: errorText(e) }));
    return () => {
      stale = true;
    };
  }, [debounced]);
  // 只顯示和目前兩段語法相符的結果，改到一半時不留著舊的差異
  const current = ready && settled?.pair === pair ? settled : null;

  return (
    <PageBody>
      <PageHeader
        title="語法比對"
        subtitle="兩段很長的語法到底差在哪裡。"
        actions={
          <button
            className="btn btn-secondary"
            onClick={() => {
              setA(b);
              setB(a);
            }}
          >
            <ArrowLeftRight className="size-4" /> 左右對調
          </button>
        }
      />
      {loadError && (
        <div className="mb-4">
          <ErrorBanner message={loadError} />
        </div>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        <Side id="compare-a" label="原本的" value={a} onChange={setA} />
        <Side id="compare-b" label="新的" value={b} onChange={setB} />
      </div>
      <section className="card mt-4">
        <h2 className="border-b border-zinc-100 px-4 py-3 text-sm font-semibold sm:px-5 dark:border-zinc-800">差異</h2>
        {!ready ? (
          <Empty icon={GitCompareArrows} title="兩邊都貼上語法就會開始比對">
            紅色刪除線是原本有、新的沒有的字；綠色是新加的字。
          </Empty>
        ) : !current ? (
          <div className="px-4 sm:px-5">
            <Loading label="比對中…" />
          </div>
        ) : current.error ? (
          <div className="p-4">
            <ErrorBanner message={current.error} />
          </div>
        ) : current.diff?.same ? (
          <Empty icon={Equal} title="兩段語法一模一樣" />
        ) : (
          <div className="p-4 sm:p-5">
            <DiffView segments={current.diff?.segments ?? []} />
            <p className="hint mt-3">
              <del className="diff-del">刪除線</del> 是原本有、新的沒有的字；<ins className="diff-ins">底色</ins> 是新加的字。
            </p>
          </div>
        )}
      </section>
    </PageBody>
  );
}
