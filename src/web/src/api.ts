import type {
  Account,
  AuthState,
  SetupInput,
  CheckResult,
  InspectInput,
  InspectionResult,
  AnalysisInput,
  AnalysisResult,
  Comment,
  DiffResult,
  Group,
  HistoryEntry,
  ImportPreview,
  Keyword,
  KeywordDetail,
  KeywordInput,
  KeywordPage,
  ListFilter,
  LogicPreview,
  Meta,
  Role,
  Stats,
  TagCount,
  User,
} from "./types";

/** session 過期或沒登入會收到 401；App 聽到這個事件就回到登入頁。 */
export const UNAUTHORIZED_EVENT = "kv:unauthorized";

/** 後端回 `{"error": "訊息"}` 時丟出這個，訊息直接給使用者看。 */
export class ApiError extends Error {
  readonly status: number;
  /** 完整的回應內容（匯入失敗時裡面有每一列的問題） */
  readonly data: unknown;
  constructor(status: number, message: string, data: unknown) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

/** 連線與註冊模組的錯誤是英文加上固定的 `code`；照 `code` 換成中文。 */
const CODE_TEXT: Record<string, string> = {
  access_denied: "沒有權限，或這個請求不是從本站送出的。",
  access_unavailable: "連線與存取服務暫時無法使用，請稍後再試。",
  account_limit: "帳號數量已達上限，請聯絡管理員。",
  account_pending: "帳號正等待管理員審核，核准後才能使用。",
  account_rejected: "帳號申請未獲核准，請聯絡管理員。",
  account_unavailable: "這個帳號目前無法使用，請聯絡管理員。",
  already_signed_in: "你已經登入了，請先登出再註冊其他帳號。",
  client_limit: "等待中的應用程式太多，請先使用管理員註冊的應用。",
  credential_limit: "有效的 API 金鑰已達上限，請先撤銷不用的金鑰。",
  flow_limit: "等待中的請求太多，請稍後再試。",
  identity_conflict: "這個外部帳號已綁定其他帳號。",
  invalid_client_metadata: "應用名稱或回呼網址不符合規定；網址只能是 HTTPS 或本機（loopback）位址。",
  invalid_credential: "金鑰名稱、有效天數或通道不符合規定。",
  invalid_display_name: "顯示名稱要 1 到 100 個字元。",
  invalid_password: "密碼需為 8 到 200 個字元",
  invalid_request: "這個請求無效或已經過期，請重新開始。",
  invalid_review: "拒絕時要填原因，最多 500 個字元。",
  invalid_scope: "至少要選一個權限。",
  invalid_token: "登入已過期，請重新登入。",
  invalid_username: "帳號要 3 到 64 個字元，只能用英文字母、數字和 . _ -",
  last_login_method: "這是最後一個登入方式。先設定密碼或綁定另一個帳號，才能解除。",
  not_found: "找不到這筆資料，可能已經被移除。",
  provider_disabled: "這個登入供應商還沒設定，請聯絡管理員。",
  registration_already_reviewed: "這筆申請已由其他管理員處理。",
  registration_closed: "目前未開放註冊，請聯絡管理員。",
  setup_required: "請先建立第一位管理員。",
  username_taken: "這個帳號已經有人使用。",
};

function messageOf(status: number, data: unknown): string {
  if (typeof data === "object" && data !== null) {
    const { error, code } = data as { error?: unknown; code?: unknown };
    if (typeof code === "string" && Object.hasOwn(CODE_TEXT, code)) return CODE_TEXT[code];
    if (typeof error === "string") return error;
  }
  if (status === 413) return "送出的內容太大了。";
  if (status >= 502 && status <= 504) return `伺服器暫時沒有回應（${status}），請稍後再試。`;
  return `伺服器回應 ${status}，請稍後再試。`;
}

/** 這兩個端點的 401 是「帳號或密碼不對」，不是登入過期。 */
const SIGN_IN_PATHS = ["/auth/login", "/auth/setup"];

/** 所有 `/api` 請求都走這裡，登入過期、閘道錯誤和斷線的處理才會一致。 */
export async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const init: RequestInit = { method, headers: {}, credentials: "same-origin", cache: "no-store" };
  if (body instanceof Blob) {
    init.body = body;
    (init.headers as Record<string, string>)["content-type"] = "text/csv";
  } else if (body !== undefined) {
    init.body = JSON.stringify(body);
    (init.headers as Record<string, string>)["content-type"] = "application/json";
  }
  let res: Response;
  let text: string;
  try {
    res = await fetch(`/api${path}`, init);
    text = await res.text();
  } catch {
    throw new ApiError(0, "連不上伺服器，請檢查網路後再試一次。", undefined);
  }
  let data: unknown;
  let readable = true;
  try {
    data = text ? JSON.parse(text) : undefined;
  } catch {
    readable = false;
  }
  if (res.status === 401 && !SIGN_IN_PATHS.includes(path)) {
    window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
  }
  if (!res.ok) throw new ApiError(res.status, messageOf(res.status, data), data);
  // 例如代理伺服器插進來的登入頁：狀態是 200，內容卻是 HTML
  if (!readable) throw new ApiError(res.status, "伺服器的回應看不懂，請重新整理後再試。", undefined);
  return data as T;
}

const get = <T>(path: string) => request<T>("GET", path);
const post = <T>(path: string, body?: unknown) => request<T>("POST", path, body ?? {});
const patch = <T>(path: string, body: unknown) => request<T>("PATCH", path, body);
const del = <T = void>(path: string) => request<T>("DELETE", path);

function query(params: object): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") q.set(k, String(v));
  }
  const s = q.toString();
  return s ? `?${s}` : "";
}

export const api = {
  meta: () => get<Meta>("/meta"),

  authState: () => get<AuthState>("/auth/state"),
  // 顯示名稱沒填就不送，後端會用帳號當名字
  setup: (input: SetupInput) =>
    post<User>("/auth/setup", { ...input, display_name: input.display_name || undefined }),
  login: (username: string, password: string) => post<User>("/auth/login", { username, password }),
  logout: () => post<void>("/auth/logout"),
  updateMe: (displayName: string) => patch<User>("/auth/me", { display_name: displayName }),
  changePassword: (currentPassword: string, newPassword: string) =>
    post<void>("/auth/password", { current_password: currentPassword, new_password: newPassword }),

  users: () => get<Account[]>("/users"),
  createUser: (input: { username: string; display_name: string; password: string; role: Role }) =>
    post<Account>("/users", { ...input, display_name: input.display_name || undefined }),
  updateUser: (id: number, input: { display_name?: string; role?: Role; disabled?: boolean; password?: string }) =>
    patch<Account>(`/users/${id}`, input),

  groups: () => get<Group[]>("/groups"),
  createGroup: (name: string, memberIds: number[]) => post<Group>("/groups", { name, member_ids: memberIds }),
  updateGroup: (id: number, input: { name?: string; member_ids?: number[] }) => patch<Group>(`/groups/${id}`, input),
  deleteGroup: (id: number) => del(`/groups/${id}`),

  keywords: (filter: ListFilter = {}) => get<KeywordPage>(`/keywords${query(filter)}`),
  keyword: (id: number) => get<KeywordDetail>(`/keywords/${id}`),
  randomKeyword: () => get<Keyword | null>("/keywords/random"),
  createKeyword: (input: KeywordInput) => post<Keyword>("/keywords", input),
  updateKeyword: (id: number, input: KeywordInput) =>
    patch<{ keyword: Keyword; cascaded: number }>(`/keywords/${id}`, input),
  deleteKeyword: (id: number, cascade: boolean) =>
    del<{ deleted: number }>(`/keywords/${id}${query({ cascade: cascade || undefined })}`),
  history: (id: number) => get<HistoryEntry[]>(`/keywords/${id}/history`),
  setFavorite: (id: number, favorite: boolean) =>
    request<{ favorite: boolean }>(favorite ? "PUT" : "DELETE", `/keywords/${id}/favorite`),
  importCsv: (file: Blob) => request<{ created: number }>("POST", "/keywords/import", file),
  /** 只檢查、回預覽，不寫入 */
  previewCsv: (file: Blob) => request<ImportPreview>("POST", "/keywords/import?dry_run=true", file),
  exportUrl: (filter: ListFilter) => `/api/keywords/export${query({ ...filter, page: undefined, page_size: undefined })}`,

  comments: (keywordId: number) => get<Comment[]>(`/keywords/${keywordId}/comments`),
  addComment: (keywordId: number, body: string) => post<Comment>(`/keywords/${keywordId}/comments`, { body }),
  updateComment: (id: number, body: string) => patch<Comment>(`/comments/${id}`, { body }),
  deleteComment: (id: number) => del(`/comments/${id}`),

  tags: () => get<TagCount[]>("/tags"),
  stats: () => get<Stats>("/stats"),

  check: (expression: string, precise = true) => post<CheckResult>("/tools/check", { expression, precise }),
  inspect: (input: InspectInput) => post<InspectionResult>("/tools/inspect", input),
  analyze: (input: AnalysisInput) => post<AnalysisResult>("/tools/analyze", input),
  /** 存檔前預覽組合方式；編號的意思、循環引用和展開都由後端判斷 */
  previewLogic: (logic: string, keywordId?: number) =>
    post<LogicPreview>("/tools/logic", { logic, keyword_id: keywordId }),
  diff: (a: string, b: string) => post<DiffResult>("/tools/diff", { a, b }),
};
