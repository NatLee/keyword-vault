import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { expect, test } from "vitest";
import { ToastProvider } from "../components/ui";
import { fakeApi } from "../test/fakeApi";
import { detail, frozenCombination } from "../test/fixtures";
import type { KeywordDetail } from "../types";
import { KeywordDetailPage } from "./KeywordDetail";

function show(keyword: KeywordDetail) {
  const calls = fakeApi({
    [`GET /keywords/${keyword.id}`]: () => keyword,
    [`GET /keywords/${keyword.id}/history`]: () => [],
    [`GET /keywords/${keyword.id}/comments`]: () => [
      { id: 3, body: "舊留言", user_id: 1, user_name: "阿哲", created_at: "2026-01-05T08:00:00Z", updated_at: "2026-01-05T08:00:00Z", can_edit: true, can_delete: true },
    ],
    [`DELETE /keywords/${keyword.id}`]: () => ({ deleted: 3 }),
    "DELETE /comments/3": () => undefined,
  });
  render(
    <MemoryRouter initialEntries={[`/keywords/${keyword.id}`]}>
      <ToastProvider>
        <Routes>
          <Route path="/keywords/:id" element={<KeywordDetailPage />} />
          <Route path="/keywords" element={<p>清單</p>} />
        </Routes>
      </ToastProvider>
    </MemoryRouter>,
  );
  return calls;
}

test("刪除前列出直接和間接用到它的組合，看不到的只給編號，刪完說實際刪了幾個", async () => {
  show(
    detail({
      dependents: [{ id: 33, theme: "飲料全品類" }],
      descendants: [
        { id: 33, theme: "飲料全品類" },
        { id: 35, theme: null },
      ],
    }),
  );
  await userEvent.click(await screen.findByRole("button", { name: "刪除" }));
  const dialog = screen.getByRole("dialog", { name: "刪除關鍵字" });
  expect(within(dialog).getByText("手搖飲")).toBeInTheDocument();
  expect(within(dialog).getByText("飲料全品類")).toBeInTheDocument();
  expect(within(dialog).getByText("#35")).toBeInTheDocument();
  await userEvent.click(within(dialog).getByRole("button", { name: "連同 2 個組合關鍵字一起刪除" }));
  expect(await screen.findByText("已刪除 3 個關鍵字")).toBeInTheDocument();
  expect(await screen.findByText("清單")).toBeInTheDocument();
});

test("別人的組合用到它時先說不能刪，不讓人按了才失敗", async () => {
  const calls = show(detail({ descendants: [{ id: 9, theme: null }], cascade_blocked: 1 }));
  await userEvent.click(await screen.findByRole("button", { name: "刪除" }));
  const dialog = screen.getByRole("dialog");
  expect(within(dialog).getByText(/有 1 個別人的組合關鍵字/)).toBeInTheDocument();
  expect(within(dialog).getByRole("button", { name: "刪除" })).toBeDisabled();
  expect(calls.some((c) => c.method === "DELETE")).toBe(false);
});

test("停住的組合說明為什麼不再更新", async () => {
  show(frozenCombination);
  expect(await screen.findByText("停止更新")).toBeInTheDocument();
  expect(screen.getByText("這個組合停在先前的內容。")).toBeInTheDocument();
  expect(screen.queryByText(/這個組合關鍵字會跟著更新/)).not.toBeInTheDocument();
});

test("改成私人之後，仍說明用到它的組合裡還有它的內容", async () => {
  show(detail({ visibility: "private", descendants: [{ id: 33, theme: "飲料全品類" }] }));
  expect(await screen.findByText(/用到它的 1 個組合關鍵字裡也有它的內容/)).toBeInTheDocument();
});

test("刪留言要先確認，對話框裡看得到是哪一則", async () => {
  const calls = show(detail());
  await userEvent.click(await screen.findByTitle("刪除留言"));
  const dialog = screen.getByRole("dialog", { name: "刪除留言" });
  expect(within(dialog).getByText("舊留言")).toBeInTheDocument();
  expect(calls.some((c) => c.method === "DELETE")).toBe(false);
  await userEvent.click(within(dialog).getByRole("button", { name: "刪除留言" }));
  await waitFor(() => expect(calls.some((c) => c.method === "DELETE" && c.path === "/comments/3")).toBe(true));
});
