import { useId, useState } from "react";
import type { FindingRecord, Route } from "../../../model/records.mts";
import { ROUTE_SAYS } from "./filters.ts";
import { Button } from "../components/ui/button.tsx";
import { Textarea } from "../components/ui/textarea.tsx";
import { Markdown } from "../shared/markdown/Markdown.tsx";
import { State } from "../shared/chips.tsx";

/** What each route costs, so the choice reads as a consequence and not a label. */
const MEANS: Record<Route, string> = {
  "before-this-change": "Own PR first, this one stacks on it",
  "this-change": "Blocks the merge",
  "follow-up-pr": "Right after merge, own branch",
  issue: "Tracked here or upstream, not scheduled",
};

/**
 * How to fix a finding, and when to address it.
 *
 * Two questions side by side on purpose: "use an iterator" is how, "open an
 * issue" is when. The accepted fix is the plan whichever route carries it.
 */
export function Fixes({
  record: given,
  save,
}: {
  record: FindingRecord;
  /** Absent where the finding cannot be changed: the picks show, the buttons do not work. */
  save?:
    | ((
        record: FindingRecord,
        patch: Record<string, unknown>,
      ) => Promise<FindingRecord>)
    | undefined;
}) {
  const ids = useId();
  const [saving, setSaving] = useState(false),
    [error, setError] = useState<string | null>(null),
    [saved, setSaved] = useState<FindingRecord | null>(null),
    [draft, setDraft] = useState<string | null>(null);
  // The live refresh lags a save, so a second click must build on what the save returned.
  const record =
    saved?.id === given.id && saved.revision > given.revision ? saved : given;
  const fixes = record.fixes ?? [];
  const run = (patch: Record<string, unknown>, then?: () => void) => {
    if (!save) return;
    setSaving(true);
    setError(null);
    void save(record, patch)
      .then((next) => {
        setSaved(next);
        then?.();
      })
      .catch((why: unknown) =>
        setError(why instanceof Error ? why.message : String(why)),
      )
      .finally(() => setSaving(false));
  };
  // The server numbers a fix without an id, so the new one is F<next>.
  const add = () =>
    draft?.trim() &&
    run({ fixes: [...fixes, { description: draft.trim() }] }, () =>
      setDraft(null),
    );
  return (
    <section
      aria-label="Fixes"
      className="@container min-w-0 max-w-[680px] text-[0.95rem]"
    >
      <div className="grid gap-4 @[560px]:grid-cols-[minmax(0,1fr)_200px]">
        {error && (
          <p role="alert" className="text-sm @[560px]:col-span-2">
            Could not save: {error}
          </p>
        )}
        <div className="min-w-0">
          <h2 className="mb-2 text-sm font-medium text-muted">
            How to fix
            {fixes.length > 0 &&
              ` · ${fixes.length} option${fixes.length === 1 ? "" : "s"}`}
          </h2>
          <ol className="grid gap-2">
            {fixes.map((fix) => {
              const accepted = record.acceptedFix === fix.id;
              return (
                <li
                  key={fix.id}
                  // The resolved-occurrence tone, so accepted reads as settled.
                  className={`flex items-start gap-3 rounded-lg border bg-card px-4 py-3 ${accepted ? "border-done/50" : "border-line"}`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="mb-1 flex items-center gap-2 text-xs text-muted">
                      <span className="font-mono">{fix.id}</span>
                      {record.recommendedFix === fix.id && (
                        <State>Recommended</State>
                      )}
                    </div>
                    <Markdown body={fix.description} />
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className={
                      accepted
                        ? "border-done/40 bg-done/10 text-done hover:bg-done/20 hover:text-done"
                        : ""
                    }
                    aria-pressed={accepted}
                    disabled={saving || !save}
                    onClick={() =>
                      run({ acceptedFix: accepted ? null : fix.id })
                    }
                  >
                    {accepted ? "Accepted" : "Accept"}
                  </Button>
                </li>
              );
            })}
          </ol>
          {draft === null ? (
            save && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="mt-2 text-muted"
                onClick={() => setDraft("")}
              >
                + Add a fix
              </Button>
            )
          ) : (
            <form
              className="mt-2 grid gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                add();
              }}
            >
              <Textarea
                autoFocus
                aria-label="New fix"
                placeholder="How would you fix it? Markdown works."
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  // Keep the card's shortcuts out of the box.
                  event.stopPropagation();
                  if (event.key === "Escape") setDraft(null);
                  if (event.key === "Enter" && (event.metaKey || event.ctrlKey))
                    add();
                }}
              />
              <div className="flex gap-2">
                <Button
                  type="submit"
                  size="sm"
                  disabled={saving || !draft.trim()}
                >
                  Add fix
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setDraft(null)}
                >
                  Cancel
                </Button>
              </div>
            </form>
          )}
          {fixes.length === 0 && draft === null && !save && (
            <p className="text-sm text-muted">No fix proposed.</p>
          )}
        </div>
        <div role="group" aria-labelledby={`${ids}-when`} className="min-w-0">
          <h2
            id={`${ids}-when`}
            className="mb-2 text-sm font-medium text-muted"
          >
            When to address
          </h2>
          <div className="grid gap-1">
            {ROUTE_SAYS.map(([route, label]) => {
              const picked = record.route === route;
              return (
                <Button
                  key={route}
                  type="button"
                  variant="ghost"
                  // The held-tag tone: the one way this page already says "picked".
                  className={`h-auto flex-col items-start gap-0 whitespace-normal px-3 py-2 text-left ${picked ? "bg-todo/12 text-todo hover:bg-todo/20 hover:text-todo" : ""}`}
                  aria-pressed={picked}
                  aria-label={label}
                  aria-describedby={`${ids}-${route}`}
                  disabled={saving || !save}
                  onClick={() => run({ route: picked ? null : route })}
                >
                  <span>{label}</span>
                  <span
                    id={`${ids}-${route}`}
                    className="text-xs font-normal text-muted"
                  >
                    {MEANS[route]}
                  </span>
                </Button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
