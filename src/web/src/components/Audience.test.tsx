import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, test } from "vitest";
import { AppProvider } from "../context";
import { groupAudience } from "../lib/audience";
import { fakeApi } from "../test/fakeApi";
import type { Group, Keyword, User } from "../types";
import { EditorAudience, KeywordAudience } from "./Audience";

const me: User = { id: 1, username: "demo", display_name: "林小安", role: "member" };
const groups: Group[] = [
  {
    id: 10,
    name: "行銷企劃",
    members: [
      { id: 1, username: "demo", display_name: "林小安", active: true },
      { id: 2, username: "aki", display_name: "阿哲", active: true },
      { id: 3, username: "yiting", display_name: "怡婷", active: false },
    ],
  },
  {
    id: 11,
    name: "產品研究",
    members: [
      { id: 1, username: "demo", display_name: "林小安", active: true },
      { id: 4, username: "kevin", display_name: "凱文", active: true },
    ],
  },
];

const keyword = (overrides: Partial<Keyword>): Keyword => ({
  id: 5,
  theme: "連鎖咖啡店",
  expression: "咖啡&門市",
  logic: null,
  is_combination: false,
  visibility: "group",
  owner: { id: 1, username: "demo", display_name: "林小安" },
  tags: [],
  favorite: false,
  comment_count: 0,
  created_at: "2026-01-05T08:00:00Z",
  updated_at: "2026-01-05T08:00:00Z",
  can_edit: true,
  can_delete: true,
  ...overrides,
});

function withUser(ui: React.ReactNode, user: User, list: Group[]) {
  fakeApi({
    "GET /meta": () => ({ version: "1.0.0", default_slop: 20 }),
    "GET /auth/state": () => ({ setup_required: false, user }),
    "GET /groups": () => list,
  });
  render(
    <MemoryRouter>
      <AppProvider>{ui}</AppProvider>
    </MemoryRouter>,
  );
}

test("讀者只算還能登入的人，跨群組不重複", () => {
  const audience = groupAudience(groups, 1, me);
  expect(audience.groups).toEqual([
    { id: 10, name: "行銷企劃", people: 2 },
    { id: 11, name: "產品研究", people: 2 },
  ]);
  expect(audience.people).toBe(3);
  expect(audience.complete).toBe(true);
  // 其他成員只知道和擁有者共同的群組
  expect(groupAudience([groups[1]], 1, { id: 4, role: "member" }).complete).toBe(false);
});

test("編輯器選了群組：列出群組和人數", async () => {
  withUser(<EditorAudience />, me, groups);
  expect(await screen.findByText("這些群組的成員看得到：")).toBeInTheDocument();
  expect(screen.getByText("行銷企劃")).toBeInTheDocument();
  expect(screen.getByText("產品研究")).toBeInTheDocument();
  expect(screen.getByText(/共 3 人（含你）/)).toBeInTheDocument();
});

test("編輯器選了群組但不在任何群組裡：提醒只有自己看得到", async () => {
  withUser(<EditorAudience />, me, []);
  expect(await screen.findByText(/你還不在任何群組裡，選「群組」目前只有你看得到/)).toBeInTheDocument();
});

test("詳情頁：擁有者看到完整名單", async () => {
  withUser(<KeywordAudience keyword={keyword({})} />, me, groups);
  expect(await screen.findByText(/共 3 人（含你）/)).toBeInTheDocument();
  expect(screen.getByText("群組：和你在同一個群組的人看得到。")).toBeInTheDocument();
});

test("詳情頁：其他成員只看到和擁有者共同的群組", async () => {
  const kevin: User = { id: 4, username: "kevin", display_name: "凱文", role: "member" };
  withUser(<KeywordAudience keyword={keyword({ can_edit: false, can_delete: false })} />, kevin, [groups[1]]);
  expect(await screen.findByText("產品研究")).toBeInTheDocument();
  expect(screen.queryByText("行銷企劃")).not.toBeInTheDocument();
  expect(screen.getByText(/你和林小安同在上面的群組，所以看得到/)).toBeInTheDocument();
});

test("詳情頁：擁有者不在任何群組裡時提醒", async () => {
  withUser(<KeywordAudience keyword={keyword({})} />, me, []);
  expect(await screen.findByText(/你目前不在任何群組裡，這份語法現在只有你看得到/)).toBeInTheDocument();
});

test("詳情頁：私人和公開直接說明", async () => {
  withUser(<KeywordAudience keyword={keyword({ visibility: "private" })} />, me, groups);
  expect(await screen.findByText("私人：只有你看得到。")).toBeInTheDocument();
});
