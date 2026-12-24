import { AlertTriangle, Info, Loader2, X, type LucideIcon } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import { errorText } from "../lib/hooks";

export function Spinner({ className = "size-4" }: { className?: string }) {
  return <Loader2 className={`animate-spin ${className}`} aria-hidden />;
}

export function Loading({ label = "載入中…" }: { label?: string }) {
  return (
    <div className="flex items-center gap-2 py-10 text-sm text-muted">
      <Spinner /> {label}
    </div>
  );
}

export function ErrorBanner({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-200"
    >
      <AlertTriangle className="mt-1 size-4 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

/** 提醒：`warn` 是要注意的情況（例如選了「群組」但不在任何群組裡），`info` 是一般說明。 */
export function Notice({ tone = "info", children }: { tone?: "info" | "warn"; children: ReactNode }) {
  const style =
    tone === "warn"
      ? "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-200"
      : "border-zinc-200 bg-zinc-50 text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300";
  return (
    <div role="status" className={`flex items-start gap-2 rounded border px-3 py-2 text-sm ${style}`}>
      {tone === "warn" ? <AlertTriangle className="mt-1 size-4 shrink-0" /> : <Info className="mt-1 size-4 shrink-0" />}
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function Empty({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
      <div className="grid size-12 place-items-center rounded bg-brand-50 text-brand-600 dark:bg-brand-950 dark:text-brand-300">
        <Icon className="size-6" />
      </div>
      <p className="font-semibold">{title}</p>
      {children && <div className="max-w-md text-sm text-muted">{children}</div>}
    </div>
  );
}

const BADGE_TONES = {
  neutral: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  brand: "bg-brand-100 text-brand-800 dark:bg-brand-950 dark:text-brand-200",
  green: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  amber: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  red: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300",
  sky: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300",
} as const;

export type BadgeTone = keyof typeof BADGE_TONES;

export function Badge({ tone = "neutral", children, title }: { tone?: BadgeTone; children: ReactNode; title?: string }) {
  return (
    <span
      title={title}
      className={`inline-flex items-center gap-1 rounded px-2 py-1 font-sans text-xs font-semibold whitespace-nowrap ${BADGE_TONES[tone]}`}
    >
      {children}
    </span>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="workspace-heading">
      <div className="min-w-0">
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {actions && <div className="workspace-actions">{actions}</div>}
    </div>
  );
}

interface DialogProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** 「取消」右邊的動作；「取消」由對話框自己放，關掉之前才問得到要不要放棄內容 */
  footer?: ReactNode;
  /** 有沒有「取消」 */
  cancel?: boolean;
  wide?: boolean;
  /** 有還沒儲存的內容：關掉之前先確認 */
  dirty?: boolean;
  closeLabel?: string;
  /** 點背景會不會關掉 */
  backdropCloses?: boolean;
  /** 關掉之後焦點回到哪裡；預設是打開它的那個元素 */
  returnFocus?: RefObject<HTMLElement | null>;
}

/**
 * 對話框。打開時焦點放在第一個欄位（沒有欄位就放在「取消」），Tab 只在裡面繞，
 * 外面的內容設成 inert；關掉之後焦點回到原來的地方。
 */
export function Dialog({ open, ...props }: DialogProps) {
  return open ? <OpenDialog {...props} /> : null;
}

const FOCUSABLE = "a[href], button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled), summary";

function OpenDialog({
  title,
  onClose,
  children,
  footer,
  cancel = true,
  wide,
  dirty = false,
  closeLabel = "關閉",
  backdropCloses = true,
  returnFocus,
}: Omit<DialogProps, "open">) {
  const overlay = useRef<HTMLDivElement>(null);
  const [discarding, setDiscarding] = useState(false);
  const beforeAsking = useRef<Element | null>(null);

  const requestClose = () => {
    if (!dirty) return onClose();
    beforeAsking.current = document.activeElement;
    setDiscarding(true);
  };
  const keepEditing = () => {
    setDiscarding(false);
    if (beforeAsking.current instanceof HTMLElement) beforeAsking.current.focus();
  };

  useEffect(() => {
    const host = overlay.current;
    if (!host) return;
    const opener = document.activeElement;
    const outside = Array.from(document.body.children).filter(
      (el) => el !== host && !el.hasAttribute("data-toasts") && !el.hasAttribute("inert"),
    );
    for (const el of outside) el.setAttribute("inert", "");
    // 先找欄位；標題列的關閉鈕排在最前面，不能讓它搶走焦點
    (
      host.querySelector<HTMLElement>(".dialog-body :is(input, textarea, select):not(:disabled)") ??
      host.querySelector<HTMLElement>("[data-cancel]") ??
      host.querySelector<HTMLElement>("button")
    )?.focus();
    return () => {
      for (const el of outside) el.removeAttribute("inert");
      const target = returnFocus?.current ?? opener;
      if (target instanceof HTMLElement && target.isConnected) target.focus();
    };
    // 只在打開和關掉的時候搬動焦點
  }, []);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      if (discarding) keepEditing();
      else requestClose();
      return;
    }
    if (e.key !== "Tab") return;
    const stops = Array.from(overlay.current?.querySelectorAll<HTMLElement>("*") ?? []).filter((el) => el.matches(FOCUSABLE));
    if (!stops.length) return;
    const first = stops[0];
    const last = stops[stops.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  // 聽整個視窗：點過背景之後焦點可能不在對話框裡，Escape 還是要有用
  const keyHandler = useRef(onKeyDown);
  keyHandler.current = onKeyDown;
  useEffect(() => {
    const listen = (e: KeyboardEvent) => keyHandler.current(e);
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, []);

  return createPortal(
    <div ref={overlay} className="dialog-overlay">
      <div className="dialog-backdrop" onClick={backdropCloses && !discarding ? requestClose : undefined} />
      <div role="dialog" aria-modal="true" aria-label={title} className={`dialog ${wide ? "is-wide" : ""}`} tabIndex={-1}>
        <div className="dialog-head">
          <h2>{title}</h2>
          <button type="button" className="btn btn-ghost px-2" onClick={requestClose} aria-label={closeLabel}>
            <X className="size-4" />
          </button>
        </div>
        <div className="dialog-body">{children}</div>
        {discarding ? (
          <div key="asking" className="dialog-foot is-asking" role="alertdialog" aria-label="放棄內容">
            <p>有還沒儲存的內容，關掉就會不見。</p>
            <button type="button" className="btn btn-secondary" autoFocus onClick={keepEditing}>
              繼續編輯
            </button>
            <button type="button" className="btn btn-danger" onClick={onClose}>
              放棄內容
            </button>
          </div>
        ) : (
          (footer || cancel) && (
            <div key="actions" className="dialog-foot">
              {cancel && (
                <button type="button" className="btn btn-secondary" data-cancel onClick={requestClose}>
                  取消
                </button>
              )}
              {footer}
            </div>
          )
        )}
      </div>
    </div>,
    document.body,
  );
}

export interface Question {
  /** 說出要做什麼，例如「撤銷 API 金鑰」 */
  title: string;
  /** 點名對象，說清楚後果 */
  body: ReactNode;
  confirm: string;
  run: () => Promise<unknown> | void;
}

/** 刪除、撤銷、停用這類動作的確認。失敗時對話框留著，把原因說出來。 */
export function ConfirmDialog({
  question,
  onClose,
  disabled,
}: {
  question: Question | null;
  onClose: () => void;
  /** 一定做不成的時候，不讓人按 */
  disabled?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => setError(null), [question]);
  const run = async () => {
    if (!question) return;
    setBusy(true);
    setError(null);
    try {
      await question.run();
      onClose();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog
      open={question !== null}
      title={question?.title ?? ""}
      onClose={onClose}
      footer={
        <button type="button" className="btn btn-danger" disabled={busy || disabled} onClick={() => void run()}>
          {busy && <Spinner />}
          {question?.confirm}
        </button>
      }
    >
      <div className="flex flex-col gap-3 text-sm">
        {question?.body}
        {error && <ErrorBanner message={error} />}
      </div>
    </Dialog>
  );
}

/** `const [confirmation, ask] = useConfirm()`：把 `confirmation` 放進畫面，要確認時呼叫 `ask({...})`。 */
export function useConfirm(): [ReactNode, (question: Question) => void] {
  const [question, setQuestion] = useState<Question | null>(null);
  return [<ConfirmDialog question={question} onClose={() => setQuestion(null)} />, setQuestion];
}

// ───────────────────────────── 提示訊息 ─────────────────────────────

interface Toast {
  id: number;
  message: string;
  tone: "ok" | "error";
}

const ToastContext = createContext<(message: string, tone?: Toast["tone"]) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const next = useRef(1);
  const push = useCallback((message: string, tone: Toast["tone"] = "ok") => {
    const id = next.current++;
    setToasts((t) => [...t, { id, message, tone }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), tone === "error" ? 6000 : 3000);
  }, []);
  return (
    <ToastContext.Provider value={push}>
      {children}
      {createPortal(
        // 放在 body 底下：對話框會把其他內容設成 inert，提示還是要看得到、念得到
        <div className="toasts" data-toasts>
          {toasts.map((t) => (
            <div key={t.id} role={t.tone === "error" ? "alert" : "status"} className={`toast ${t.tone === "error" ? "is-error" : ""}`}>
              {t.message}
            </div>
          ))}
        </div>,
        document.body,
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
