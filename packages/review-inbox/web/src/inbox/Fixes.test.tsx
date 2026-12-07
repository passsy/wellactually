import { expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { FindingRecord } from "../../../model/records.mts";
import { Fixes } from "./Fixes.tsx";

const record = {
  id: "G1",
  revision: 3,
  route: "this-change",
  fixes: [
    { id: "F1", description: "Use a `for` loop" },
    { id: "F2", description: "Use an iterator" },
  ],
  recommendedFix: "F2",
  acceptedFix: "F1",
} as unknown as FindingRecord;

test("accepting names one fix on the finding, clicking it again clears it, and picking the active route clears it", async () => {
  const save = vi.fn<(at: FindingRecord, patch: Record<string, unknown>) => Promise<FindingRecord>>(
    (at, patch) => Promise.resolve({ ...at, ...patch, revision: at.revision + 1 } as FindingRecord),
  );
  render(<Fixes record={record} save={save} />);
  expect(screen.getByText("Recommended")).toBeTruthy();
  expect(screen.getByRole("button", { name: "In this change" }).getAttribute("aria-pressed")).toBe("true");

  await userEvent.click(screen.getByRole("button", { name: "Accept" }));
  expect(save).toHaveBeenLastCalledWith(expect.anything(), { acceptedFix: "F2" });
  await userEvent.click(screen.getByRole("button", { name: "Accepted" }));
  expect(save).toHaveBeenLastCalledWith(expect.anything(), { acceptedFix: null });

  await userEvent.click(screen.getByRole("button", { name: "In this change" }));
  expect(save).toHaveBeenLastCalledWith(expect.anything(), { route: null });
  await userEvent.click(screen.getByRole("button", { name: "Issue" }));
  expect(save).toHaveBeenLastCalledWith(expect.anything(), { route: "issue" });
  // Each click builds on the revision the previous save returned, not the stale prop.
  expect(save.mock.calls.map(([at]) => at.revision)).toEqual([3, 4, 5, 6]);
});

test("the plus adds a fix through the same save, and both questions have their own heading", async () => {
  const save = vi.fn<(at: FindingRecord, patch: Record<string, unknown>) => Promise<FindingRecord>>(
    (at, patch) => Promise.resolve({ ...at, ...patch, revision: at.revision + 1 } as FindingRecord),
  );
  render(<Fixes record={record} save={save} />);
  expect(screen.getByRole("heading", { name: "How to fix · 2 options" })).toBeTruthy();
  expect(screen.getByRole("group", { name: "When to address" })).toBeTruthy();

  await userEvent.click(screen.getByRole("button", { name: "+ Add a fix" }));
  expect(screen.getByRole("button", { name: "Add fix" })).toHaveProperty("disabled", true);
  await userEvent.type(screen.getByRole("textbox", { name: "New fix" }), "  Use `slice(1)`  ");
  await userEvent.click(screen.getByRole("button", { name: "Add fix" }));
  expect(save).toHaveBeenLastCalledWith(expect.anything(), {
    fixes: [...record.fixes!, { description: "Use `slice(1)`" }],
  });
  expect(screen.queryByRole("textbox", { name: "New fix" })).toBeNull();
});

test("a read-only finding shows no plus", () => {
  render(<Fixes record={record} />);
  expect(screen.queryByRole("button", { name: "+ Add a fix" })).toBeNull();
});
