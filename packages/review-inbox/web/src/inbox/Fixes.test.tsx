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
    { id: "F1", description: "Use a `for` loop", acceptedAt: "2026-11-26T09:00:00Z" },
    { id: "F2", description: "Use an iterator", recommended: true },
  ],
} as unknown as FindingRecord;

test("accepting a fix replaces the accepted one, and picking the active route clears it", async () => {
  const save = vi.fn((_patch: Record<string, unknown>) => Promise.resolve());
  render(<Fixes record={record} save={save} />);
  expect(screen.getByText("Recommended")).toBeTruthy();
  expect(screen.getByRole("button", { name: "In this change" }).getAttribute("aria-pressed")).toBe("true");

  await userEvent.click(screen.getByRole("button", { name: "Accept" }));
  const patch = save.mock.calls[0]![0] as unknown as { fixes: { id: string; acceptedAt?: string }[] };
  expect(patch.fixes[0]!.acceptedAt).toBeUndefined();
  expect(patch.fixes[1]!.acceptedAt).toBeTruthy();

  await userEvent.click(screen.getByRole("button", { name: "In this change" }));
  expect(save).toHaveBeenLastCalledWith({ route: null });
  await userEvent.click(screen.getByRole("button", { name: "Issue" }));
  expect(save).toHaveBeenLastCalledWith({ route: "issue" });
});
