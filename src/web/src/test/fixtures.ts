import type { KeywordDetail } from "../types";

/** 測試用的一般關鍵字；要什麼不一樣就覆寫。 */
export const detail = (overrides: Partial<KeywordDetail> = {}): KeywordDetail => ({
  id: 7,
  theme: "手搖飲",
  expression: "珍珠奶茶",
  logic: null,
  is_combination: false,
  visibility: "public",
  owner: { id: 1, username: "demo", display_name: "林小安" },
  tags: ["飲料"],
  favorite: false,
  comment_count: 0,
  created_at: "2026-01-05T08:00:00Z",
  updated_at: "2026-01-05T08:00:00Z",
  can_edit: true,
  can_delete: true,
  query_string: '"珍珠奶茶"',
  terms: ["珍珠奶茶"],
  clauses: [{ parent: null, kind: "term", joiner: null, negated: false, text: "珍珠奶茶", slop: null, output: '"珍珠奶茶"' }],
  refs: [],
  dependents: [],
  descendants: [],
  cascade_blocked: 0,
  frozen: false,
  ...overrides,
});

/** 擁有者看不到 #5 了，內容停在原來的樣子 */
export const frozenCombination = detail({
  id: 40,
  theme: "門市聲量",
  expression: "(咖啡廳)|(手搖飲)",
  logic: "#5|#2",
  is_combination: true,
  refs: [
    { id: 2, theme: "手搖飲通稱" },
    { id: 5, theme: null },
  ],
  frozen: true,
});
