import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { expect, test } from "vitest";
import { AppProvider } from "../context";
import { fakeApi } from "../test/fakeApi";
import type { Group } from "../types";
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
