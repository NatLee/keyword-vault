import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { expect, test } from "vitest";
import { App } from "../App";
import { AppProvider } from "../context";
import { ToastProvider } from "../components/ui";
import { fakeApi } from "../test/fakeApi";
const user = {
  id: 2,
  username: "reader",
  display_name: "Reader",
  role: "member",
};
const zero = { attempts: 0, successes: 0, failures: 0, pending: 0 };
const common = {
  "GET /meta": () => ({ version: "1.0.0", default_slop: 20 }),
  "GET /auth/state": () => ({ setup_required: false, user }),
  "GET /stats": () => ({
    total: 0,
    mine: 0,
    mine_private: 0,
    mine_shared: 0,
    combinations: 0,
    favorites: 0,
    monthly: [],
    contributors: [],
    recent: [],
    today: null,
  }),
  "GET /access/providers": () => ({
    items: [
      {
        provider: "github",
        name: "GitHub",
        enabled: false,
        login_start_url: "/oauth/login/github",
        disabled_code: "provider_not_configured",
      },
      {
        provider: "google",
        name: "Google",
        enabled: false,
        login_start_url: "/oauth/login/google",
        disabled_code: "provider_not_configured",
      },
    ],
  }),
  "GET /access/overview": () => ({
    identities: [],
    credentials: [],
    grants: [],
    summary: { ...zero, days: 7, timezone: "UTC" },
  }),
  "GET /access/usage": () => ({
    days: 7,
    from: "2026-11-21T00:00:00Z",
    to: "2026-11-28T00:00:00Z",
    timezone: "UTC",
    totals: zero,
    daily: [{ date: "2026-11-27", ...zero }],
  }),
  "GET /access/events": () => ({ items: [], next_cursor: null }),
};
function app(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppProvider>
        <ToastProvider>
          <App />
        </ToastProvider>
      </AppProvider>
    </MemoryRouter>,
  );
}
test("personal credential is shown once and closing removes it from the page", async () => {
  const calls = fakeApi({
    ...common,
    "POST /access/credentials": () => ({
      credential: {
        id: "key1",
        name: "Research",
        prefix: "ak_prefix",
        scopes: ["keywords:read", "expressions:read"],
        audiences: ["api", "mcp"],
        created_at: "2026-11-27T00:00:00Z",
        expires_at: "2026-12-27T00:00:00Z",
        revoked_at: null,
        last_used_at: null,
      },
      token: "ONE-TIME-TEST-KEY",
    }),
  });
  app("/connections");
  expect(
    await screen.findByRole("heading", { name: "連線與存取" }),
  ).toBeInTheDocument();
  await userEvent.type(screen.getByLabelText("金鑰名稱"), "Research");
  await userEvent.click(screen.getByRole("button", { name: "建立 API 金鑰" }));
  expect(await screen.findByText("ONE-TIME-TEST-KEY")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "關閉金鑰原值" })).toHaveFocus();
  expect(
    calls.find((c) => c.method === "POST" && c.path === "/access/credentials")
      ?.body,
  ).toEqual({
    name: "Research",
    scopes: ["keywords:read", "expressions:read"],
    audiences: ["api", "mcp"],
    expires_in_days: 30,
  });
  await userEvent.click(screen.getByRole("button", { name: "關閉金鑰原值" }));
  expect(screen.queryByText("ONE-TIME-TEST-KEY")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "建立 API 金鑰" })).toHaveFocus();
  expect(localStorage.getItem("access_token")).toBeNull();
  expect(screen.getByRole("button", { name: "綁定 GitHub" })).toBeDisabled();
  expect(screen.getAllByText("尚未設定；請管理員配置供應商。")).toHaveLength(2);
  expect(screen.getByText("UTC · 最近 7 天")).toBeInTheDocument();
});
const consent = {
  request_id: "pending1",
  client_name: "Research Client",
  redirect_host: "tool.example",
  self_registered: false,
  scopes: ["keywords:read"],
  mutating_scopes: [],
  resource: "https://vault.example/mcp",
  expires_at: "2026-11-27T12:00:00Z",
  user,
};
test("consent renders server immutable scopes and native approve/deny form", async () => {
  fakeApi({ ...common, "GET /access/consents/pending1": () => consent });
  app("/consent?request_id=pending1");
  expect(
    await screen.findByRole("heading", { name: "應用程式授權" }),
  ).toBeInTheDocument();
  expect(await screen.findByText("Research Client")).toBeInTheDocument();
  const approve = screen.getByRole("button", { name: "同意授權" });
  const form = approve.closest("form")!;
  expect(form).toHaveAttribute("action", "/oauth/consent/pending1");
  expect(form).toHaveAttribute("method", "post");
  expect(approve).toHaveAttribute("name", "decision");
  expect(approve).toHaveAttribute("value", "approve");
  expect(screen.getByRole("button", { name: "拒絕" })).toHaveAttribute(
    "value",
    "deny",
  );
  expect(form.querySelector('[name="scopes"]')).toBeNull();
  await waitFor(() =>
    expect(screen.getByText("https://vault.example/mcp")).toBeInTheDocument(),
  );
  expect(screen.getByText("tool.example")).toBeInTheDocument();
  expect(screen.queryByText(/自己登記/)).not.toBeInTheDocument();
  expect(screen.queryByText("可以改動資料")).not.toBeInTheDocument();
});
test("授權頁警告自行登記的應用，並標出能改動資料的權限", async () => {
  fakeApi({
    ...common,
    "GET /access/consents/pending1": () => ({
      ...consent,
      redirect_host: "127.0.0.1:7777",
      self_registered: true,
      scopes: ["keywords:read", "keywords:write"],
      mutating_scopes: ["keywords:write"],
    }),
  });
  app("/consent?request_id=pending1");
  expect(await screen.findByText(/這個應用程式是自己登記的/)).toBeInTheDocument();
  expect(screen.getByText("127.0.0.1:7777")).toBeInTheDocument();
  const [read, write] = screen.getAllByRole("listitem").filter((li) => li.closest("dl"));
  expect(within(read).queryByText("可以改動資料")).not.toBeInTheDocument();
  expect(within(write).getByText("可以改動資料")).toBeInTheDocument();
  expect(screen.queryByText(/仍只能讀取/)).not.toBeInTheDocument();
});

const credential = {
  id: "key1",
  name: "Research",
  prefix: "ak_prefix",
  scopes: ["keywords:read"],
  audiences: ["api"],
  created_at: "2026-11-27T00:00:00Z",
  expires_at: "2099-12-27T00:00:00Z",
  revoked_at: null,
  last_used_at: null,
};
test("撤銷金鑰要先確認，對話框說出是哪一把和後果", async () => {
  let revoked = false;
  const calls = fakeApi({
    ...common,
    "GET /access/overview": () => ({
      identities: [],
      credentials: [{ ...credential, revoked_at: revoked ? "2026-11-28T00:00:00Z" : null }],
      grants: [],
    }),
    "DELETE /access/credentials/key1": () => {
      revoked = true;
      return undefined;
    },
  });
  app("/connections");
  await userEvent.click(await screen.findByRole("button", { name: "撤銷 Research" }));
  const dialog = screen.getByRole("dialog", { name: "撤銷 API 金鑰" });
  expect(within(dialog).getByText("Research")).toBeInTheDocument();
  expect(calls.some((c) => c.method === "DELETE")).toBe(false);
  await userEvent.click(within(dialog).getByRole("button", { name: "確定撤銷" }));
  expect(await screen.findByText("已撤銷")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "撤銷 Research" })).not.toBeInTheDocument();
});
test("紀錄的結果是中文；管理員從名單選使用者，不用知道編號", async () => {
  const queries: string[] = [];
  fakeApi({
    ...common,
    "GET /auth/state": () => ({ setup_required: false, user: { ...user, role: "admin" } }),
    "GET /users": () => [{ id: 5, username: "aki", display_name: "阿哲", role: "member", disabled: false, created_at: "", keyword_count: 0 }],
    "GET /access/clients": () => ({ items: [] }),
    "GET /access/events": (_body, url) => {
      queries.push(url.searchParams.get("user_id") ?? "self");
      return {
        items: [
          { id: "e1", request_id: "r1", at: "2026-11-27T00:00:00Z", transport: "mcp", operation: "search_keywords", status: 404, outcome: "failure", duration_ms: 1 },
        ],
        next_cursor: null,
      };
    },
  });
  app("/connections");
  expect(await screen.findByRole("cell", { name: "失敗（404）" })).toBeInTheDocument();
  await screen.findByRole("option", { name: "阿哲（aki）" });
  await userEvent.selectOptions(screen.getByLabelText("使用者"), "5");
  await waitFor(() => expect(queries.at(-1)).toBe("5"));
});
test("換了篩選之後，前一批往前翻的紀錄不會混進來", async () => {
  const event = (id: string) => ({ id, request_id: id, at: "2026-11-27T00:00:00Z", transport: "api", operation: "op", status: 200, outcome: "success", duration_ms: 1 });
  let finishOld!: (value: unknown) => void;
  const calls = fakeApi({
    ...common,
    "GET /access/events": (_body, url) =>
      url.searchParams.has("cursor")
        ? new Promise((resolve) => (finishOld = resolve))
        : url.searchParams.get("transport") === "mcp"
          ? { items: [event("mcp-first")], next_cursor: null }
          : { items: [event("all-first")], next_cursor: "older" },
  });
  app("/connections");
  const more = await screen.findByRole("button", { name: "載入較早紀錄" });
  act(() => {
    more.click();
    more.click();
  });
  expect(calls.filter((c) => c.path === "/access/events")).toHaveLength(2);
  await userEvent.selectOptions(screen.getByLabelText("通道"), "mcp");
  expect(await screen.findByText("mcp-first")).toBeInTheDocument();
  finishOld({ items: [event("all-older")], next_cursor: null });
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(screen.queryByText("all-older")).not.toBeInTheDocument();
  expect(screen.queryByText("all-first")).not.toBeInTheDocument();
});
test("管理員刪除應用程式要先確認，刪掉之後重新讀清單和授權", async () => {
  let deleted = false;
  const calls = fakeApi({
    ...common,
    "GET /auth/state": () => ({ setup_required: false, user: { ...user, role: "admin" } }),
    "GET /users": () => [],
    "GET /access/clients": () => ({
      items: deleted
        ? []
        : [{ client_id: "c1", client_name: "報表工具", redirect_uris: ["https://tool.example/cb"], created_at: "2026-11-27T00:00:00Z", self_registered: true }],
    }),
    "DELETE /access/clients/c1": () => {
      deleted = true;
    },
  });
  app("/connections");
  expect(await screen.findByText("自行登記")).toBeInTheDocument();
  const button = screen.getByRole("button", { name: "刪除應用 報表工具" });
  await userEvent.click(button);
  const dialog = screen.getByRole("dialog", { name: "刪除應用程式" });
  expect(dialog).toHaveTextContent("報表工具");
  expect(dialog).toHaveTextContent("所有人給它的授權會一起刪掉");
  await userEvent.click(within(dialog).getByRole("button", { name: "取消" }));
  expect(deleted).toBe(false);
  await userEvent.click(button);
  const overviews = calls.filter((c) => c.path === "/access/overview").length;
  await userEvent.click(screen.getByRole("button", { name: "確定刪除" }));
  expect(await screen.findByText("還沒有註冊任何應用程式。")).toBeInTheDocument();
  expect(calls.filter((c) => c.path === "/access/overview").length).toBeGreaterThan(overviews);
});
