import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { expect, test, vi } from "vitest";
import { Dialog, useConfirm } from "./ui";

function Form({ onClose = () => {} }: { onClose?: () => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  return (
    <>
      <button onClick={() => setOpen(true)}>打開</button>
      <Dialog
        open={open}
        title="表單"
        dirty={text !== ""}
        onClose={() => {
          setOpen(false);
          onClose();
        }}
        footer={<button>儲存</button>}
      >
        <input aria-label="名字" value={text} onChange={(e) => setText(e.target.value)} />
      </Dialog>
    </>
  );
}

test("焦點放在第一個欄位、Tab 在對話框裡繞、關掉回到原來的按鈕", async () => {
  const { container } = render(<Form />);
  const opener = screen.getByRole("button", { name: "打開" });
  await userEvent.click(opener);
  expect(screen.getByLabelText("名字")).toHaveFocus();
  expect(container).toHaveAttribute("inert");

  screen.getByRole("button", { name: "儲存" }).focus();
  await userEvent.tab();
  expect(screen.getByRole("button", { name: "關閉" })).toHaveFocus();
  await userEvent.tab({ shift: true });
  expect(screen.getByRole("button", { name: "儲存" })).toHaveFocus();

  await userEvent.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(container).not.toHaveAttribute("inert");
  expect(opener).toHaveFocus();
});

test("有還沒儲存的內容：Escape、取消和點背景都先問，選繼續編輯就回到原來的地方", async () => {
  const onClose = vi.fn();
  render(<Form onClose={onClose} />);
  await userEvent.click(screen.getByRole("button", { name: "打開" }));
  await userEvent.type(screen.getByLabelText("名字"), "很長的語法");

  await userEvent.keyboard("{Escape}");
  expect(screen.getByText(/有還沒儲存的內容/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "繼續編輯" })).toHaveFocus();
  await userEvent.click(screen.getByRole("button", { name: "繼續編輯" }));
  expect(screen.getByLabelText("名字")).toHaveFocus();
  expect(screen.getByLabelText("名字")).toHaveValue("很長的語法");

  await userEvent.click(document.querySelector(".dialog-backdrop")!);
  expect(onClose).not.toHaveBeenCalled();
  await userEvent.keyboard("{Escape}");
  await userEvent.click(screen.getByRole("button", { name: "取消" }));
  expect(onClose).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole("button", { name: "放棄內容" }));
  expect(onClose).toHaveBeenCalledTimes(1);
});

test("確認對話框先把焦點放在取消；動作失敗時留著並說明原因", async () => {
  const run = vi.fn().mockRejectedValueOnce(new Error("伺服器忙碌")).mockResolvedValueOnce(undefined);
  function Page() {
    const [confirmation, ask] = useConfirm();
    return (
      <>
        <button onClick={() => ask({ title: "刪除群組", body: "要刪除「行銷」嗎？", confirm: "確定刪除", run })}>刪除</button>
        {confirmation}
      </>
    );
  }
  render(<Page />);
  await userEvent.click(screen.getByRole("button", { name: "刪除" }));
  expect(screen.getByRole("button", { name: "取消" })).toHaveFocus();
  expect(run).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole("button", { name: "確定刪除" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("伺服器忙碌");
  await userEvent.click(screen.getByRole("button", { name: "確定刪除" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});
