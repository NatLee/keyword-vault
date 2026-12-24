import { CircleAlert, CircleCheck } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api } from "../api";
import { errorText, useDebounced } from "../lib/hooks";
import type { CheckResult, LogicPreview } from "../types";
import { CopyBlock } from "./Expression";
import { Spinner } from "./ui";

/**
 * 停止輸入後送去後端檢查，只回傳和目前輸入相符的結果；晚到的舊結果直接丟掉。
 * `key` 是空的時候不檢查。
 */
function useServerCheck<T>(key: string, run: () => Promise<T>) {
  const debounced = useDebounced(key, 250);
  const latest = useRef(run);
  latest.current = run;
  const [settled, setSettled] = useState<{ key: string; result: T | null; failure: string | null } | null>(null);

  useEffect(() => {
    // 又開始打字了：等停下來再問
    if (!debounced || debounced !== key) return;
    let stale = false;
    latest
      .current()
      .then((result) => !stale && setSettled({ key: debounced, result, failure: null }))
      .catch((e) => !stale && setSettled({ key: debounced, result: null, failure: errorText(e) }));
    return () => {
      stale = true;
    };
  }, [debounced, key]);

  const current = key && settled?.key === key ? settled : null;
  return {
    result: current?.result ?? null,
    failure: current?.failure ?? null,
    pending: key !== "" && current === null,
  };
}

/** 邊打邊檢查語法。`expression` 是空的時候不檢查。 */
export function useCheck(expression: string, precise = true) {
  return useServerCheck<CheckResult>(expression.trim() ? `${precise}:${expression}` : "", () => api.check(expression, precise));
}

/** 邊打邊預覽組合方式。編號的意思由後端判斷，前端不解析。 */
export function useLogicPreview(logic: string, keywordId?: number) {
  return useServerCheck<LogicPreview>(logic.trim() ? `${keywordId ?? ""}:${logic}` : "", () => api.previewLogic(logic, keywordId));
}

/**
 * 檢查結果：正確時顯示送給搜尋引擎的 query_string，錯誤時說哪裡錯。
 * 檢查中保留同樣大小的框，邊打字下面的內容才不會上下跳；舊的結果不會留著。
 */
export function CheckResultView({
  result,
  failure,
  pending,
}: {
  result: CheckResult | null;
  failure: string | null;
  pending: boolean;
}) {
  if (failure || (result && !result.valid)) {
    return (
      <p role="status" className="check-line is-bad">
        <CircleAlert className="size-4 shrink-0" />
        <span>
          {failure ?? (result && !result.valid && result.error.message)}
          {!failure && result && !result.valid && result.error.position !== null && `（第 ${result.error.position + 1} 個字元）`}
        </span>
      </p>
    );
  }
  if (result?.valid) {
    return (
      <div role="status">
        <CopyBlock
          text={result.query_string}
          heading={
            <p className="check-line is-ok">
              <CircleCheck className="size-4 shrink-0" /> 語法正確，query_string 如下
            </p>
          }
        />
      </div>
    );
  }
  return pending ? (
    <div aria-hidden="true">
      <div className="copy-head">
        <p className="check-line text-muted">
          <Spinner /> 檢查中…
        </p>
      </div>
      <div className="code-well">
        <code className="expr block">&nbsp;</code>
      </div>
    </div>
  ) : null;
}
