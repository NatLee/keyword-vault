import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { expect, test } from "vitest";
import { fakeApi } from "../test/fakeApi";
import { detail } from "../test/fixtures";
import { Compare } from "./Compare";

const show = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Compare />
    </MemoryRouter>,
  );
const check = { "POST /tools/check": () => ({ valid: true, query_string: "q", terms: [], clauses: [] }) };

test("用編號帶入語法，不把整段語法塞進網址", async () => {
  fakeApi({ ...check, "GET /keywords/7": () => detail({ expression: "很長的語法" }) });
  show("/compare?keyword=7");
  await waitFor(() => expect(screen.getByLabelText("原本的")).toHaveValue("很長的語法"));
});

test("改了內容之後，不把舊的差異留在畫面上", async () => {
  let finish!: (value: unknown) => void;
  fakeApi({
    ...check,
    "POST /tools/diff": (body) =>
      (body as { b: string }).b === "茶"
        ? { same: false, segments: [{ op: "insert", text: "OLD" }] }
        : new Promise((resolve) => (finish = resolve)),
  });
  show("/compare?a=咖啡&b=茶");
  expect(await screen.findByText("OLD")).toBeInTheDocument();
  await userEvent.type(screen.getByLabelText("新的"), "葉");
  expect(screen.queryByText("OLD")).not.toBeInTheDocument();
  expect(screen.getByText("比對中…")).toBeInTheDocument();
  await waitFor(() => expect(finish).toBeDefined());
  finish({ same: false, segments: [{ op: "insert", text: "NEW" }] });
  expect(await screen.findByText("NEW")).toBeInTheDocument();
});
