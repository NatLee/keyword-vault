import { Check, Copy } from "lucide-react";
import { useRef, useState, type ReactNode, type RefObject } from "react";
import { copyText, selectText } from "../lib/clipboard";
import { tokenize, type Token } from "../lib/highlight";
import type { DiffSegment } from "../types";
import { useToast } from "./ui";

const TOKEN_CLASS: Record<Token["kind"], string> = {
  term: "",
  operator: "px-1 font-semibold text-brand-600 dark:text-brand-300",
  paren: "text-muted",
  near: "font-semibold text-amber-600 dark:text-amber-400",
  ref: "rounded bg-sky-100 px-1 text-sky-800 dark:bg-sky-950 dark:text-sky-300",
};

/** 上了色的關鍵字語法。`clamp` 時最多顯示兩行；`refs` 是組合方式，把 `#3` 標成引用。 */
export function Expression({ value, clamp, refs }: { value: string; clamp?: boolean; refs?: boolean }) {
  return (
    <code className={`expr ${clamp ? "line-clamp-2" : "block"}`}>
      {tokenize(value, refs).map((t, i) => (
        <span key={i} className={TOKEN_CLASS[t.kind]}>
          {t.text}
        </span>
      ))}
    </code>
  );
}

/** 兩段語法的差異：刪掉的畫紅色刪除線，加上的畫綠色。 */
export function DiffView({ segments }: { segments: DiffSegment[] }) {
  return (
    <code className="expr block">
      {segments.map((s, i) =>
        s.op === "equal" ? (
          <span key={i}>{s.text}</span>
        ) : s.op === "insert" ? (
          <ins key={i} className="diff-ins">
            {s.text}
          </ins>
        ) : (
          <del key={i} className="diff-del">
            {s.text}
          </del>
        ),
      )}
    </code>
  );
}

/**
 * 複製按鈕。瀏覽器不讓網頁複製時會明說，並選取 `source` 裡的文字讓人自己按複製，
 * 不會讓人以為複製好了、結果貼出上一次的內容。
 */
export function CopyButton({
  text,
  label = "複製",
  source,
  className = "btn btn-ghost px-2 py-1 text-xs",
}: {
  text: string;
  label?: string;
  source?: RefObject<HTMLElement | null>;
  className?: string;
}) {
  const toast = useToast();
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const copy = async () => {
    const ok = await copyText(text);
    setState(ok ? "copied" : "failed");
    window.setTimeout(() => setState("idle"), ok ? 1500 : 6000);
    if (ok) return;
    if (source?.current) selectText(source.current);
    toast(
      source?.current
        ? "瀏覽器不讓網頁自動複製。已經幫你選取文字，請按 Ctrl+C（Mac 是 ⌘C）。"
        : "瀏覽器不讓網頁自動複製，請自己選取文字再複製。",
      "error",
    );
  };
  return (
    <button type="button" className={className} onClick={() => void copy()}>
      {state === "copied" ? <Check className="size-4" /> : <Copy className="size-4" />}
      {state === "copied" ? "已複製" : state === "failed" ? "沒有複製成功" : label}
    </button>
  );
}

/** 一段可以複製的文字：標題、動作和內容。很長的內容在框裡捲動，不把後面的東西推走。 */
export function CopyBlock({
  heading,
  text,
  children,
  actions,
  copyLabel,
  copyClass,
}: {
  heading: ReactNode;
  text: string;
  /** 上了色的內容；不給就直接顯示 `text` */
  children?: ReactNode;
  actions?: ReactNode;
  copyLabel?: string;
  copyClass?: string;
}) {
  const source = useRef<HTMLDivElement>(null);
  return (
    <div className="min-w-0">
      <div className="copy-head">
        {heading}
        <span className="flex shrink-0 items-center gap-1">
          {actions}
          <CopyButton text={text} label={copyLabel} source={source} className={copyClass} />
        </span>
      </div>
      <div ref={source} className="code-well">
        {children ?? <code className="expr block">{text}</code>}
      </div>
    </div>
  );
}
