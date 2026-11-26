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
  const save = vi.fn((_patch: Record<string, unknown>) => Promise.resolve());
  render(<Fixes record={record} save={save} />);
  expect(screen.getByText("Recommended")).toBeTruthy();
  expect(screen.getByRole("button", { name: "In this change" }).getAttribute("aria-pressed")).toBe("true");

  await userEvent.click(screen.getByRole("button", { name: "Accept" }));
  expect(save).toHaveBeenLastCalledWith({ acceptedFix: "F2" });
  await userEvent.click(screen.getByRole("button", { name: "Accepted" }));
  expect(save).toHaveBeenLastCalledWith({ acceptedFix: null });

  await userEvent.click(screen.getByRole("button", { name: "In this change" }));
  expect(save).toHaveBeenLastCalledWith({ route: null });
  await userEvent.click(screen.getByRole("button", { name: "Issue" }));
  expect(save).toHaveBeenLastCalledWith({ route: "issue" });
});
