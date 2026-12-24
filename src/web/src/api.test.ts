import { afterEach, expect, test, vi } from "vitest";
import { api, request, UNAUTHORIZED_EVENT } from "./api";
import { accessRequest } from "./lib/access";
import { registrationRequest } from "./registration/api";

const signedOut = vi.fn();
window.addEventListener(UNAUTHORIZED_EVENT, signedOut);
afterEach(() => signedOut.mockClear());

const reply = (status: number, body: string) => vi.stubGlobal("fetch", vi.fn(async () => new Response(body, { status })));
const everyWrapper = [
  ["一般", () => request("GET", "/keywords")],
  ["連線與存取", () => accessRequest("/overview")],
  ["註冊", () => registrationRequest("registrations")],
] as const;

test.each(everyWrapper)("%s：閘道回 HTML 時說伺服器暫時沒有回應，不是 JSON 解析錯誤", async (_name, call) => {
  reply(502, "<html>Bad Gateway</html>");
  await expect(call()).rejects.toMatchObject({ status: 502, message: "伺服器暫時沒有回應（502），請稍後再試。" });
  reply(200, "<html>登入代理</html>");
  await expect(call()).rejects.toThrow("伺服器的回應看不懂");
});

test.each(everyWrapper)("%s：登入過期會通知回到登入頁", async (_name, call) => {
  reply(401, JSON.stringify({ error: "Authentication required", code: "invalid_token" }));
  await expect(call()).rejects.toThrow();
  expect(signedOut).toHaveBeenCalledTimes(1);
});

test.each(everyWrapper)("%s：斷線有中文說明", async (_name, call) => {
  vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("Failed to fetch"))));
  await expect(call()).rejects.toThrow("連不上伺服器");
});

test("密碼打錯的 401 不算登入過期", async () => {
  reply(401, JSON.stringify({ error: "帳號或密碼不對" }));
  await expect(api.login("nat", "wrong")).rejects.toThrow("帳號或密碼不對");
  expect(signedOut).not.toHaveBeenCalled();
});

test("連線模組的英文錯誤照 code 換成中文", async () => {
  reply(400, JSON.stringify({ error: "Credential limit reached", code: "credential_limit" }));
  await expect(accessRequest("/credentials", "POST", {})).rejects.toThrow("有效的 API 金鑰已達上限");
});
