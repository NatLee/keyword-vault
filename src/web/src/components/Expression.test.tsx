import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import { CopyBlock, Expression } from "./Expression";
import { ToastProvider } from "./ui";

const original = Object.getOwnPropertyDescriptor(document, "execCommand");
afterEach(() => {
  if (original) Object.defineProperty(document, "execCommand", original);
  else delete (document as { execCommand?: unknown }).execCommand;
});

/** http 的內網網址：沒有 navigator.clipboard，只剩 execCommand */
async function copyWithoutClipboard(works: boolean) {
  const user = userEvent.setup();
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: undefined });
  const copied: string[] = [];
  Object.defineProperty(document, "execCommand", {
    configurable: true,
    value: vi.fn(() => {
      copied.push((document.activeElement as HTMLTextAreaElement).value);
      return works;
    }),
  });
  render(
    <ToastProvider>
      <CopyBlock heading="query_string" text={'"奶茶" OR "咖啡"'} />
    </ToastProvider>,
  );
  await user.click(screen.getByRole("button", { name: "複製" }));
  return copied;
}

test("沒有剪貼簿 API 時改用 execCommand，一樣複製得到", async () => {
  expect(await copyWithoutClipboard(true)).toEqual(['"奶茶" OR "咖啡"']);
  expect(screen.getByRole("button", { name: "已複製" })).toHaveFocus();
});

test("真的複製不了：明說，並選取文字讓人自己複製", async () => {
  await copyWithoutClipboard(false);
  expect(screen.getByRole("alert")).toHaveTextContent("已經幫你選取文字");
  expect(screen.getByRole("button", { name: "沒有複製成功" })).toBeInTheDocument();
  expect(window.getSelection()?.toString()).toBe('"奶茶" OR "咖啡"');
});

test("只有組合方式才把 #編號 標成引用", () => {
  const { container, rerender } = render(<Expression value="#618|雙11" />);
  expect(container.querySelector(".text-sky-800")).toBeNull();
  rerender(<Expression value="#618|#11" refs />);
  expect(container.querySelectorAll(".text-sky-800")).toHaveLength(2);
});
