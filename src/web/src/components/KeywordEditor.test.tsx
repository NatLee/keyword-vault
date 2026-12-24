import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { expect, test, vi } from "vitest";
import { AppProvider } from "../context";
import { fakeApi } from "../test/fakeApi";
import { detail, frozenCombination } from "../test/fixtures";
import type { Group, KeywordDetail } from "../types";
import { KeywordEditor } from "./KeywordEditor";
import { ToastProvider } from "./ui";

function open(groups: Group[]) {
  fakeApi({
    "GET /meta": () => ({ version: "1.0.0", default_slop: 20 }),
    "GET /auth/state": () => ({ setup_required: false, user: { id: 1, username: "demo", display_name: "林小安", role: "member" } }),
    "GET /groups": () => groups,
  });
  render(
    <MemoryRouter>
      <AppProvider>
        <ToastProvider>
          <KeywordEditor open onClose={() => {}} onSaved={() => {}} />
        </ToastProvider>
      </AppProvider>
    </MemoryRouter>,
  );
}

test("選「群組」才顯示誰看得到", async () => {
  open([{ id: 10, name: "行銷企劃", members: [{ id: 1, username: "demo", display_name: "林小安", active: true }, { id: 2, username: "aki", display_name: "阿哲", active: true }] }]);
  expect(screen.queryByText("這些群組的成員看得到：")).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole("radio", { name: /群組/ }));
  expect(await screen.findByText("這些群組的成員看得到：")).toBeInTheDocument();
  expect(screen.getByText("行銷企劃")).toBeInTheDocument();
  expect(screen.getByText(/共 2 人（含你）/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole("radio", { name: /私人/ }));
  expect(screen.queryByText("這些群組的成員看得到：")).not.toBeInTheDocument();
});

test("不在任何群組裡選「群組」會提醒", async () => {
  open([]);
  await userEvent.click(screen.getByRole("radio", { name: /群組/ }));
  expect(await screen.findByText(/你還不在任何群組裡/)).toBeInTheDocument();
});

function edit(keyword: KeywordDetail | undefined, routes: Parameters<typeof fakeApi>[0] = {}) {
  const onSaved = vi.fn();
  const calls = fakeApi({
    "GET /keywords": () => ({ items: [detail({ id: 1, theme: "珍珠奶茶" }), detail({ id: 2, theme: "咖啡" })], total: 2, page: 1, page_size: 8 }),
    "POST /tools/check": () => ({ valid: true, query_string: "q", terms: [], clauses: [] }),
    ...routes,
  });
  render(
    <MemoryRouter>
      <ToastProvider>
        <KeywordEditor open keyword={keyword} onClose={() => {}} onSaved={onSaved} />
      </ToastProvider>
    </MemoryRouter>,
  );
  return { calls, onSaved };
}

test("停住的組合：不送組合方式，主題、標籤和分享範圍還是改得了", async () => {
  const { calls, onSaved } = edit(frozenCombination, {
    "PATCH /keywords/40": (body) => ({ keyword: { ...frozenCombination, ...(body as object) }, cascaded: 0 }),
  });
  expect(screen.getByText(/你現在看不到 #5/)).toBeInTheDocument();
  await userEvent.clear(screen.getByLabelText("主題"));
  await userEvent.type(screen.getByLabelText("主題"), "新名字");
  await userEvent.click(screen.getByRole("radio", { name: /私人/ }));
  await userEvent.click(screen.getByRole("button", { name: "儲存" }));
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  expect(calls.find((c) => c.method === "PATCH")?.body).toEqual({ theme: "新名字", visibility: "private", tags: ["飲料"] });
  expect(calls.some((c) => c.path === "/tools/logic")).toBe(false);
});

test("組合方式能不能存由後端預覽決定，前端不自己判斷", async () => {
  const { calls } = edit(undefined, {
    "POST /tools/logic": (body) =>
      (body as { logic: string }).logic === "#1|#2"
        ? {
            valid: true,
            refs: [
              { id: 1, theme: "珍珠奶茶" },
              { id: 2, theme: "咖啡" },
            ],
            expression: "(a)|(b)",
            query_string: "a OR b",
            terms: [],
            clauses: [],
          }
        : { valid: false, refs: [], error: { message: "組合關鍵字至少要用到兩個不同的關鍵字", position: null } },
  });
  await userEvent.click(screen.getByRole("radio", { name: /組合關鍵字/ }));
  await userEvent.type(screen.getByLabelText("主題"), "飲料");
  await userEvent.type(screen.getByLabelText("組合方式"), "#1&#1");
  expect(await screen.findByText("組合關鍵字至少要用到兩個不同的關鍵字")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "新增" })).toBeDisabled();

  await userEvent.clear(screen.getByLabelText("組合方式"));
  await userEvent.type(screen.getByLabelText("組合方式"), "#1|#2");
  expect(await screen.findByText("a OR b")).toBeInTheDocument();
  expect(await screen.findByRole("list", { name: "用到的關鍵字" })).toHaveTextContent("#1珍珠奶茶#2咖啡");
  expect(screen.getByRole("button", { name: "新增" })).toBeEnabled();
  expect(calls.some((c) => c.path === "/tools/check")).toBe(false);
});

test("點關鍵字或運算子會放進游標的位置，不是一律接在最後", async () => {
  edit(undefined, { "POST /tools/logic": () => ({ valid: false, refs: [], error: { message: "x", position: null } }) });
  await userEvent.click(screen.getByRole("radio", { name: /組合關鍵字/ }));
  const logic = screen.getByLabelText<HTMLInputElement>("組合方式");
  await userEvent.type(logic, "()!#3");
  logic.setSelectionRange(1, 1);
  fireEvent.select(logic);
  await userEvent.click(await screen.findByTitle("把 #1 放進組合方式"));
  await userEvent.click(screen.getByRole("button", { name: "|" }));
  await userEvent.click(screen.getByTitle("把 #2 放進組合方式"));
  expect(logic).toHaveValue("(#1|#2)!#3");
});

test("一般關鍵字超過 5,000 字元時不能存，並說明原因", async () => {
  edit(undefined);
  await userEvent.type(screen.getByLabelText("主題"), "長");
  fireEvent.change(screen.getByLabelText("關鍵字語法"), { target: { value: "a".repeat(5001) } });
  expect(screen.getByText(/一般關鍵字太長了/)).toBeInTheDocument();
  await screen.findByText(/語法正確/);
  expect(screen.getByRole("button", { name: "新增" })).toBeDisabled();
});

test("縮小分享範圍時，提醒內容已經在別人的組合裡", async () => {
  edit(detail({ descendants: [{ id: 33, theme: null }] }));
  expect(screen.queryByText(/收不回來/)).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole("radio", { name: /私人/ }));
  expect(screen.getByText(/有 1 個組合關鍵字用到它.*收不回來/)).toBeInTheDocument();
});
