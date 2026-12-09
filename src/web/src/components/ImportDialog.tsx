import { FileUp, FolderOpen } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api, ApiError } from "../api";
import { VISIBILITY_LABEL } from "../lib/format";
import { errorText } from "../lib/hooks";
import type { ImportPreview, ImportProblem, Visibility } from "../types";
import { VisibilityBadge } from "./KeywordBits";
import { Dialog, ErrorBanner, Notice, Spinner, useToast } from "./ui";

const VISIBILITIES: Visibility[] = ["private", "group", "public"];

/** 範例檔：三種分享範圍各一列，欄位和匯出的檔案一樣。 */
export const TEMPLATE = [
  "﻿主題,關鍵字,分享範圍,標籤",
  "手搖飲,珍珠奶茶|(珍珠 鮮奶 ~),公開,飲料;熱門",
  `咖啡,咖啡|拿鐵|(精品 咖啡 ~),${VISIBILITY_LABEL.group},飲料`,
  "電動車,(電動車|電動機車)&補助!二手,私人,交通",
  "",
].join("\n");

function problemsOf(e: unknown): ImportProblem[] {
  return e instanceof ApiError ? ((e.data as { rows?: ImportProblem[] } | undefined)?.rows ?? []) : [];
}

/** 預覽的結果：數量、分享範圍、群組、標籤和要注意的地方。 */
function PreviewSummary({ preview }: { preview: ImportPreview }) {
  const grouped = preview.visibility.group;
  return (
    <section className="import-preview" aria-label="匯入預覽">
      <p className="import-preview-title">
        會新增 <strong>{preview.rows}</strong> 個關鍵字
      </p>
      <ul className="import-preview-counts">
        {VISIBILITIES.map((v) => (
          <li key={v}>
            <VisibilityBadge visibility={v} />
            <span>{preview.visibility[v]} 個</span>
          </li>
        ))}
      </ul>
      {grouped > 0 && preview.groups.length > 0 && (
        <p className="hint">「群組」的語法會給這些群組的成員看：{preview.groups.join("、")}。</p>
      )}
      {preview.tags.length > 0 && (
        <p className="hint">
          標籤：{preview.tags.map((t) => `${t.name}（${t.count}）`).join("、")}
          {preview.tag_total > preview.tags.length && `，共 ${preview.tag_total} 個`}
        </p>
      )}
      {preview.warnings.map((w) => (
        <Notice key={w.code} tone="warn">
          {w.message}
        </Notice>
      ))}
    </section>
  );
}

/**
 * 從 CSV 匯入一般關鍵字。選好檔案先預覽（不寫入），確認之後才真的匯入；
 * 有任何一列有問題就整批不匯入，並列出每一列的問題。
 */
export function ImportDialog({ open, onClose, onImported }: { open: boolean; onClose: () => void; onImported: () => void }) {
  const toast = useToast();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [checking, setChecking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [problems, setProblems] = useState<ImportProblem[]>([]);
  // 換了檔案之後，舊檔案的預覽結果要丟掉
  const latest = useRef<File | null>(null);

  useEffect(() => {
    if (!open) return;
    latest.current = null;
    setFile(null);
    setPreview(null);
    setChecking(false);
    setError(null);
    setProblems([]);
  }, [open]);

  const choose = async (next: File | null) => {
    latest.current = next;
    setFile(next);
    setPreview(null);
    setError(null);
    setProblems([]);
    if (!next) return;
    setChecking(true);
    try {
      const result = await api.previewCsv(next);
      if (latest.current === next) setPreview(result);
    } catch (e) {
      if (latest.current !== next) return;
      setError(errorText(e));
      setProblems(problemsOf(e));
    } finally {
      if (latest.current === next) setChecking(false);
    }
  };

  const submit = async () => {
    if (!file || !preview) return;
    setBusy(true);
    setError(null);
    setProblems([]);
    try {
      const { created } = await api.importCsv(file);
      toast(`匯入了 ${created} 個關鍵字`);
      onImported();
    } catch (e) {
      setPreview(null);
      setError(errorText(e));
      setProblems(problemsOf(e));
    } finally {
      setBusy(false);
    }
  };

  const ready = Boolean(file && preview && preview.rows > 0 && !checking && !busy);

  return (
    <Dialog
      open={open}
      wide
      title="從 CSV 匯入"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            取消
          </button>
          <button type="button" className="btn btn-primary" disabled={!ready} onClick={() => void submit()}>
            {busy ? <Spinner /> : <FileUp className="size-4" />}
            {preview && preview.rows > 0 ? `匯入 ${preview.rows} 個關鍵字` : "匯入"}
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-4 text-sm">
        <p className="text-zinc-600 dark:text-zinc-300">
          第一列是欄位名稱：<code>主題</code>、<code>關鍵字</code>，另外可以有 <code>分享範圍</code>（私人、群組、公開，沒寫是私人）和{" "}
          <code>標籤</code>（用 <code>;</code> 分開）。舊版平台的 <code>是否分享（是/否）</code> 也認得：「是」匯入成群組、「否」是私人。
          選好檔案會先預覽，確認後才寫入；有一列不對就整批不匯入。
        </p>
        <a
          className="w-fit text-brand-700 hover:underline dark:text-brand-300"
          href={`data:text/csv;charset=utf-8,${encodeURIComponent(TEMPLATE)}`}
          download="keywords-template.csv"
        >
          下載範例檔
        </a>
        <div>
          <span className="label" id="import-file-label">
            CSV 檔
          </span>
          {/* 自己的按鈕和檔名，不用瀏覽器的檔案選擇器外觀：字樣跟著介面，不跟著瀏覽器語言。
              真正的 <input type="file"> 只是看不見，鍵盤一樣能聚焦、名稱一樣是「CSV 檔」。 */}
          <label className="file-picker">
            <input
              id="import-file"
              type="file"
              accept=".csv,text/csv"
              className="visually-hidden"
              aria-labelledby="import-file-label"
              aria-describedby="import-file-name"
              onChange={(e) => {
                const chosen = e.target.files?.[0] ?? null;
                // 清掉值，同一個檔案改完再選一次也會重新預覽
                e.target.value = "";
                void choose(chosen);
              }}
            />
            <span className="btn btn-secondary py-1" aria-hidden="true">
              <FolderOpen className="size-4" />
              選擇檔案
            </span>
            <span id="import-file-name" className={`file-picker-name ${file ? "" : "is-empty"}`}>
              {file ? file.name : "尚未選擇檔案"}
            </span>
          </label>
        </div>
        {checking && (
          <p role="status" className="flex items-center gap-2 text-zinc-600 dark:text-zinc-300">
            <Spinner /> 正在檢查每一列…
          </p>
        )}
        {preview && preview.rows === 0 && <Notice>這個檔案沒有可以匯入的資料列。</Notice>}
        {preview && preview.rows > 0 && <PreviewSummary preview={preview} />}
        {error && <ErrorBanner message={error} />}
        {problems.length > 0 && (
          <div className="max-h-56 overflow-y-auto rounded border border-zinc-200 dark:border-zinc-800">
            <table className="w-full">
              <thead className="sticky top-0 bg-zinc-50 dark:bg-zinc-900">
                <tr>
                  <th className="th w-14">列</th>
                  <th className="th">主題</th>
                  <th className="th">問題</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {problems.map((p) => (
                  <tr key={p.line}>
                    <td className="td tabular-nums">{p.line}</td>
                    <td className="td">{p.theme}</td>
                    <td className="td text-rose-700 dark:text-rose-300">{p.message}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Dialog>
  );
}
