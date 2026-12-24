export type Role = "admin" | "member";
export type Visibility = "private" | "group" | "public";

export interface Meta {
  version: string;
  /** `~` 後面沒寫數字時用的距離 */
  default_slop: number;
}

export interface User {
  id: number;
  username: string;
  display_name: string;
  role: Role;
}

export interface AuthState {
  /** 還沒有任何帳號：第一個進來的人要先建立管理員 */
  setup_required: boolean;
  setup_token_required?: boolean;
  setup_token_configured?: boolean;
  user: User | null;
}

export interface SetupInput {
  username: string;
  display_name: string;
  password: string;
  setup_token?: string;
}

export interface Account extends User {
  account_status?: "active" | "pending" | "rejected";
  disabled: boolean;
  created_at: string;
  keyword_count: number;
}

export interface Member {
  id: number;
  username: string;
  display_name: string;
  /** 還能登入（沒被停用、不是待審核或已拒絕）；只有這些人實際看得到群組語法 */
  active?: boolean;
}

export interface Group {
  id: number;
  name: string;
  members: Member[];
}

export interface Keyword {
  id: number;
  theme: string;
  expression: string;
  /** 組合關鍵字的組合方式，例如 `(#3|#5)!#8`；一般關鍵字是 null */
  logic: string | null;
  is_combination: boolean;
  visibility: Visibility;
  owner: Member;
  tags: string[];
  favorite: boolean;
  comment_count: number;
  created_at: string;
  updated_at: string;
  can_edit: boolean;
  can_delete: boolean;
}

export interface Linked {
  id: number;
  /** 看不到的關鍵字沒有主題 */
  theme: string | null;
}

export interface KeywordDetail extends Keyword {
  query_string: string;
  terms: string[];
  clauses: Clause[];
  refs: Linked[];
  /** 直接用到它的組合關鍵字 */
  dependents: Linked[];
  /** 直接或間接用到它的組合關鍵字；刪除時會一起刪掉 */
  descendants: Linked[];
  /** `descendants` 裡有幾個是別人的、所以刪不了；管理員是 0 */
  cascade_blocked: number;
  /** 擁有者看不到其中一個引用了，語法停在原來的內容 */
  frozen: boolean;
}

export interface KeywordPage {
  items: Keyword[];
  total: number;
  page: number;
  page_size: number;
}

export type Scope = "all" | "mine" | "shared" | "favorites";
export type Kind = "plain" | "combination";
export type Sort = "updated" | "created" | "theme";

export interface ListFilter {
  q?: string;
  tag?: string;
  scope?: Scope;
  kind?: Kind;
  visibility?: Visibility;
  sort?: Sort;
  page?: number;
  page_size?: number;
}

export interface KeywordInput {
  theme?: string;
  expression?: string;
  logic?: string;
  visibility?: Visibility;
  tags?: string[];
}

export interface HistoryEntry {
  id: number;
  /** 修改之前的語法 */
  expression: string;
  user_name: string | null;
  created_at: string;
}

export interface Comment {
  id: number;
  body: string;
  user_id: number;
  user_name: string;
  created_at: string;
  updated_at: string;
  can_edit: boolean;
  can_delete: boolean;
}

export interface TagCount {
  name: string;
  count: number;
}

export interface Stats {
  total: number;
  mine: number;
  mine_private: number;
  mine_shared: number;
  combinations: number;
  favorites: number;
  monthly: { month: string; count: number }[];
  contributors: { name: string; count: number }[];
  recent: Keyword[];
  today: Keyword | null;
}

export interface Clause {
  parent: number | null;
  kind: "term" | "proximity" | "group";
  joiner: "AND" | "OR" | null;
  negated: boolean;
  text: string | null;
  slop: number | null;
  output: string | null;
}

export type CheckResult =
  | { valid: true; query_string: string; terms: string[]; clauses: Clause[] }
  | { valid: false; error: { message: string; /** 從 0 算；說不出位置時是 null */ position: number | null } };

/** `POST /tools/logic`：和存檔用同一套判斷 */
export type LogicPreview = CheckResult & {
  /** 用到的編號，照出現順序；看不到或不存在的沒有主題 */
  refs: Linked[];
  /** 展開之後的語法，`valid` 時才有 */
  expression?: string;
};

export interface InspectInput {
  expression: string;
  filter_expression?: string;
  precise?: boolean;
  default_slop?: number;
}
export interface CompiledInspection {
  query_string: string;
  terms: string[];
  clauses: Clause[];
}
export interface InspectionArtifact {
  schema_version: 1;
  expression: string;
  filter_expression: string | null;
  options: { precise: boolean; default_slop: number };
  query: CompiledInspection;
  filter: CompiledInspection | null;
  query_string: string;
}
export type InspectionResult =
  | { valid: true; inspection: InspectionArtifact }
  | { valid: false; error: { source: "expression" | "filter"; message: string; position: number } };

export interface AnalysisInput {
  expression: string;
  mode: "normal" | "search";
  precise: boolean;
}
export interface AnalysisResult {
  engine: string;
  engine_version: string;
  mode: "normal" | "search";
  dictionary: {id:string;sha256:string};
  offset_unit: "unicode_scalar";
  leaves: {clause:number;text:string;negated:boolean;tokens:{text:string;start:number;end:number}[]}[];
}

export interface DiffSegment {
  op: "equal" | "insert" | "delete";
  text: string;
}

export interface DiffResult {
  same: boolean;
  segments: DiffSegment[];
}

export interface ImportProblem {
  line: number;
  theme: string;
  message: string;
}

/** `POST /keywords/import?dry_run=true` 的回應：照真的匯入檢查過，但沒有寫入 */
export interface ImportPreview {
  dry_run: true;
  /** 會新增的關鍵字數 */
  rows: number;
  visibility: Record<Visibility, number>;
  /** 出現最多的標籤（最多 20 個） */
  tags: TagCount[];
  /** 不重複的標籤總數 */
  tag_total: number;
  /** 匯入的人所在的群組；「群組」語法會給這些群組的人看 */
  groups: string[];
  warnings: { code: string; message: string }[];
}
