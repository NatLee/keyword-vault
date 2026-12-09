import { expect, test } from "vitest";
import { PASSWORD_HINT, PASSWORD_MAX, PASSWORD_MIN, passwordLength, passwordLengthOk } from "./passwordRules";

test("所有密碼都是 8 到 200 個字元", () => {
  expect([PASSWORD_MIN, PASSWORD_MAX]).toEqual([8, 200]);
  expect(PASSWORD_HINT).toBe("8 到 200 個字元。");
  expect(passwordLengthOk("a".repeat(7))).toBe(false);
  expect(passwordLengthOk("a".repeat(8))).toBe(true);
  expect(passwordLengthOk("a".repeat(200))).toBe(true);
  expect(passwordLengthOk("a".repeat(201))).toBe(false);
});

test("長度以字元計算，不是位元組或 UTF-16", () => {
  // 200 個中文字是 600 bytes，仍然可以；emoji 在 JS 裡佔兩個 UTF-16 單位，只算一個字元
  expect(passwordLengthOk("密".repeat(200))).toBe(true);
  expect(passwordLengthOk("密".repeat(201))).toBe(false);
  expect(passwordLength("🔑".repeat(8))).toBe(8);
  expect(passwordLengthOk("🔑".repeat(7))).toBe(false);
});
