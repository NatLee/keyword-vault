import { expect, test } from "vitest";
import { displayNameOk, usernameOk } from "./accountRules";

test("帳號 3 到 64 個字元，只能用英文字母、數字和 . _ -", () => {
  expect(usernameOk("abc")).toBe(true);
  expect(usernameOk("a".repeat(64))).toBe(true);
  for (const bad of ["ab", "a".repeat(65), "with space", "中文帳號", ""]) expect(usernameOk(bad), bad).toBe(false);
});

test("顯示名稱以字元計，最多 100 個", () => {
  expect(displayNameOk("字".repeat(100))).toBe(true);
  expect(displayNameOk("𠮷".repeat(100))).toBe(true);
  expect(displayNameOk("字".repeat(101))).toBe(false);
});
