import { useState } from "react";
import type { FindingRecord, Route } from "../../../model/records.mts";
import { Button } from "../components/ui/button.tsx";
import { Markdown } from "../shared/markdown/Markdown.tsx";
import { State } from "../shared/chips.tsx";

const ROUTE_LABELS: [Route, string][] = [
  ["this-change", "In this change"],
  ["follow-up-pr", "Follow-up PR"],
  ["issue", "Issue"],
];

/**
 * How to fix a finding, and where that work lands.
 *
 * Two questions on purpose: "use an iterator" is how, "open an issue" is
 * where. The accepted fix is the plan whichever route carries it.
 */
export function Fixes({
  record,
  save,
}: {
  record: FindingRecord;
  save: (patch: Record<string, unknown>) => Promise<void>;
}) {
  const [saving, setSaving] = useState(false),
    [error, setError] = useState<string | null>(null);
  const run = (patch: Record<string, unknown>) => {
    setSaving(true);
    setError(null);
    void save(patch)
      .catch((why: unknown) =>
        setError(why instanceof Error ? why.message : String(why)),
      )
      .finally(() => setSaving(false));
  };
  return (
    <section
      aria-label="Fixes"
      className="min-w-0 max-w-[680px] overflow-hidden rounded-lg border border-line bg-card text-[0.95rem]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3">
        <h2 className="text-sm font-medium text-muted">Fixes</h2>
        <div role="group" aria-label="Route" className="flex gap-1">
          {ROUTE_LABELS.map(([route, label]) => (
            <Button
              key={route}
              type="button"
              size="sm"
              variant={record.route === route ? "secondary" : "ghost"}
              aria-pressed={record.route === route}
              disabled={saving}
              onClick={() =>
                run({ route: record.route === route ? null : route })
              }
            >
              {label}
            </Button>
          ))}
        </div>
      </div>
      {error && (
        <p role="alert" className="px-5 pt-3 text-sm">
          Could not save: {error}
        </p>
      )}
      {(record.fixes ?? []).length === 0 ? (
        <p className="px-5 py-4 text-sm text-muted">No fix proposed.</p>
      ) : (
        <ol className="divide-y divide-line">
          {record.fixes!.map((fix) => (
            <li key={fix.id} className="flex items-start gap-3 px-5 py-4">
              <div className="min-w-0 flex-1">
                {record.recommendedFix === fix.id && (
                  <div className="mb-2">
                    <State>Recommended</State>
                  </div>
                )}
                <Markdown body={fix.description} />
              </div>
              <Button
                type="button"
                size="sm"
                variant={record.acceptedFix === fix.id ? "secondary" : "outline"}
                aria-pressed={record.acceptedFix === fix.id}
                disabled={saving}
                onClick={() =>
                  run({
                    acceptedFix: record.acceptedFix === fix.id ? null : fix.id,
                  })
                }
              >
                {record.acceptedFix === fix.id ? "Accepted" : "Accept"}
              </Button>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
