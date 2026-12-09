import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { fakeApi } from "../test/fakeApi";
import type { ImportPreview } from "../types";
import { ImportDialog, TEMPLATE } from "./ImportDialog";
import { ToastProvider } from "./ui";

const csv = () => new File(["主題,關鍵字,是否分享（是/否）\n咖啡,咖啡|拿鐵,是\n紅茶,紅茶,否\n"], "keywords.csv", { type: "text/csv" });

const preview = (overrides: Partial<ImportPreview> = {}): ImportPreview => ({
  dry_run: true,
  rows: 3,
  visibility: { private: 1, group: 2, public: 0 },
  tags: [{ name: "飲料", count: 2 }],
  tag_total: 1,
  groups: [],
  warnings: [
    { code: "no_group", message: "你還不在任何群組裡：這 2 筆「群組」語法在管理員把你加進群組之前，只有你看得到。" },
  ],
  ...overrides,
});

function open(onImported = vi.fn()) {
  render(
    <ToastProvider>
      <ImportDialog open onClose={() => {}} onImported={onImported} />
    </ToastProvider>,
  );
  return onImported;
}

test("選好檔案先預覽：顯示數量、標籤和沒有群組的提醒，確認後才真的匯入", async () => {
  const urls: string[] = [];
  const calls = fakeApi({
    "POST /keywords/import": (_body, url) => {
      urls.push(url.search);
      return url.searchParams.get("dry_run") === "true" ? preview() : { created: 3 };
    },
  });
  const onImported = open();
  await userEvent.upload(screen.getByLabelText("CSV 檔"), csv());

  const summary = await screen.findByRole("region", { name: "匯入預覽" });
  expect(summary).toHaveTextContent("會新增 3 個關鍵字");
  expect(summary).toHaveTextContent(/私人\s*1 個/);
  expect(summary).toHaveTextContent(/群組\s*2 個/);
  expect(summary).toHaveTextContent("飲料（2）");
  expect(screen.getByText(/你還不在任何群組裡/)).toBeInTheDocument();
  // 預覽沒有寫入：只送了一次 dry_run
  expect(urls).toEqual(["?dry_run=true"]);

  await userEvent.click(screen.getByRole("button", { name: "匯入 3 個關鍵字" }));
  await waitFor(() => expect(onImported).toHaveBeenCalled());
  expect(urls).toEqual(["?dry_run=true", ""]);
  expect(calls.filter((c) => c.path === "/keywords/import")).toHaveLength(2);
});

test("在群組裡時列出群組，不提醒", async () => {
  fakeApi({ "POST /keywords/import": () => preview({ groups: ["行銷企劃", "產品研究"], warnings: [] }) });
  open();
  await userEvent.upload(screen.getByLabelText("CSV 檔"), csv());
  expect(await screen.findByText("「群組」的語法會給這些群組的成員看：行銷企劃、產品研究。")).toBeInTheDocument();
  expect(screen.queryByText(/你還不在任何群組裡/)).not.toBeInTheDocument();
});

test("預覽有問題的列：列出問題、不能匯入", async () => {
  const urls: string[] = [];
  // 後端回 400 和每一列的問題
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      urls.push(new URL(String(input), "http://localhost").search);
      return new Response(
        JSON.stringify({ error: "有 1 列有問題，這次沒有匯入任何關鍵字", rows: [{ line: 3, theme: "紅茶", message: "關鍵字語法錯誤" }] }),
        { status: 400, headers: { "content-type": "application/json" } },
      );
    }),
  );
  open();
  await userEvent.upload(screen.getByLabelText("CSV 檔"), csv());
  expect(await screen.findByText("有 1 列有問題，這次沒有匯入任何關鍵字")).toBeInTheDocument();
  expect(screen.getByText("關鍵字語法錯誤")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "匯入" })).toBeDisabled();
  expect(urls).toEqual(["?dry_run=true"]);
});

test("選檔用介面自己的按鈕和檔名，不是瀏覽器的檔案選擇器", async () => {
  fakeApi({ "POST /keywords/import": () => preview() });
  open();
  const input = screen.getByLabelText("CSV 檔");
  expect(input).toHaveAttribute("type", "file");
  expect(input).toHaveClass("visually-hidden");
  expect(input).toHaveAccessibleName("CSV 檔");
  expect(screen.getByText("選擇檔案")).toBeInTheDocument();
  expect(screen.getByText("尚未選擇檔案")).toBeInTheDocument();
  expect(input).toHaveAccessibleDescription("尚未選擇檔案");
  input.focus();
  expect(input).toHaveFocus();

  await userEvent.upload(input, csv());
  expect(await screen.findByText("keywords.csv")).toBeInTheDocument();
  expect(screen.queryByText("尚未選擇檔案")).not.toBeInTheDocument();
  expect(input).toHaveAccessibleDescription("keywords.csv");
});

test("範例檔三種分享範圍都有，欄位和匯出一樣", () => {
  const [header, ...rows] = TEMPLATE.trimEnd().split("\n");
  expect(header).toBe("﻿主題,關鍵字,分享範圍,標籤");
  expect(rows.map((r) => r.split(",")[2])).toEqual(["公開", "群組", "私人"]);
});
