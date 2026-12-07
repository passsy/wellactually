import type { Tool } from "./tools.mts";
import {
  createFindingRecord,
  getFindingRecord,
  listFindingRecords,
  updateFindingRecord,
  deleteFindingRecord,
  createOccurrence,
  getOccurrence,
  listOccurrences,
  updateOccurrence,
  deleteOccurrence,
} from "./crud.mts";
const string = { type: "string" };
const prefix = { type: "string", pattern: "^[A-Za-z]$", description: "ID letter. Creation assigns the next number starting at 1 for this letter in this review. Defaults to G for findings, O for occurrences." };
const strings = { type: "array", items: string };
const entry = (
  properties: Record<string, unknown>,
  required: string[] = [],
) => ({ type: "object", properties, required, additionalProperties: false });
const entries = (
  properties: Record<string, unknown>,
  required: string[] = [],
) => ({ type: "array", items: entry(properties, required) });
const state = { type: "string", enum: ["open", "closed"] };
const closure = {
  anyOf: [
    { type: "null" },
    entry(
      {
        reason: {
          type: "string",
          enum: ["resolved", "rejected", "disproven", "superseded"],
        },
        explanation: string,
        supersededBy: strings,
      },
      ["reason", "explanation"],
    ),
  ],
};
const evidence = entries(
  {
    id: string,
    kind: { type: "string", enum: ["source", "reasoning", "test"] },
    polarity: { type: "string", enum: ["supports", "contradicts"] },
    description: string,
    artifacts: {
      ...strings,
      description: "Artifact paths are relative to the reviewed repository, never to the agent working directory. For proofs stored beside the checkout, pass an absolute path. For test evidence, attach only a runnable test/probe source file or a Markdown proof document containing the complete test or reproduction, exact run command, prerequisites, expected/actual result and limits. Prefer one self-contained proof per claim. Do not attach raw stdout/stderr .txt or .log dumps, standalone patches/diffs, grep output or baseline dumps; keep those as internal working files and summarize decisive results in the proof document. A test that did not run is a limitation, not executable proof.",
    },
    occurrenceIds: strings,
  },
  ["kind", "polarity", "description"],
);
const assessments = entries(
  {
    id: string,
    author: string,
    authorType: { type: "string", enum: ["human", "agent"] },
    conclusion: string,
    reason: string,
    at: string,
  },
  ["author", "authorType", "conclusion", "reason"],
);
const links = entries(
  {
    id: string,
    kind: string,
    url: string,
    commit: string,
    description: string,
  },
  ["kind"],
);
const common = { state, closure, evidence, assessments, links };
const finding = {
  ...common,
  verdict: {
    type: "string",
    enum: ["undecided", "accepted", "invalid", "tolerated"],
  },
  reportedAt: {
    type: ["string", "null"],
    description:
      "ISO timestamp when the author was told. Null clears reporting. Independent of verdict, resolution and comment links.",
  },
  title: string,
  description: string,
  rules: entries({ id: string, url: string, note: string }, ["id"]),
  priority: { type: "string", enum: ["p0", "p1", "p2", "p3", "p4"] },
  tags: strings,
  note: { type: ["string", "null"] },
  fixes: {
    ...entries(
      {
        id: string,
        description: {
          type: "string",
          description:
            "Markdown for one alternative code change, with inline code or a diff fence, e.g. \"Iterate with `for (var i = 1; …)`\".",
        },
      },
      ["description"],
    ),
    description:
      "Alternative ways to change the code. Ids default to F1, F2, … in order. Where the work lands is route, not a fix.",
  },
  recommendedFix: {
    type: ["string", "null"],
    description:
      "Id of the fix you would pick. Change it whenever a better fix comes up. Null clears it.",
  },
  acceptedFix: {
    type: ["string", "null"],
    description:
      "Id of the fix chosen by the user, or by you on their request or when working alone. Null clears it.",
  },
  route: {
    anyOf: [
      { type: "null" },
      { type: "string", enum: ["before-this-change", "this-change", "follow-up-pr", "issue"] },
    ],
    description:
      "Where the work lands. before-this-change: a separate pull request that merges first, and the reviewed change stacks on it. this-change: fix it in the reviewed change before it merges. follow-up-pr: a separate pull request after this one. issue: track it as an issue, in the reviewed repository or upstream where the defect lives. Usually set; independent of scope tags. Null clears it.",
  },
  origins: entries(
    { run: string, source: string, unit: string, rule: string, quote: string },
    ["run", "source", "unit"],
  ),
  metadata: { type: "object", additionalProperties: true },
};
const location = {
  file: string,
  line: { type: "integer", minimum: 1 },
  endLine: { type: "integer", minimum: 1 },
  commit: string,
  note: string,
  kind: { type: "string", enum: ["metadata"] },
  subject: { type: "string", enum: ["pr-title", "pr-body", "commit-message"] },
  text: string,
};
const occurrence = {
  ...common,
  findingId: string,
  title: {
    type: ["string", "null"],
    description:
      "Short headline that tells this occurrence apart from the finding's other occurrences: where it is or which case it covers, such as \"In the pairing flow\" or \"iOS: BleMeshClient.reset\". Not the defect again. Null clears it.",
  },
  description: { type: ["string", "null"] },
  locations: entries(location, ["file", "line"]),
};
const address = { repo: string, target: string, actor: string };
const revision = {
  id: string,
  expectedRevision: { type: "integer", minimum: 1 },
};
function tool(
  name: string,
  description: string,
  properties: Record<string, unknown>,
  required: string[],
  run: Tool["run"],
  readOnlyHint = false,
): Tool {
  return {
    name,
    description,
    inputSchema: entry({ ...address, ...properties }, ["target", ...required]),
    annotations: {
      readOnlyHint,
      destructiveHint: name.startsWith("delete_"),
      openWorldHint: false,
    },
    run,
  };
}
export const CRUD_TOOLS: Tool[] = [
  tool(
    "create_finding",
    "Create a finding with a headline title naming the defect or the change needed, and a description for the author whose first sentence says what breaks, with detail in descending importance and the remedy last. Length follows the argument: a one-line fix is one line. Put the scope (introduced, newly-exposed, incomplete-fix, pre-existing, current) in tags. Offer alternative fixes, set recommendedFix when there are several, and set route to where the work should land. Keep investigation detail in evidence/assessments and locations on occurrences. No candidate kind or verification status. User verdict, reportedAt, evidence, assessments, links and lifecycle are independent. Add separately addressable occurrences with create_occurrence. Optional idempotencyKey makes retries return the original record.",
    { finding: entry(finding, ["title"]), prefix, idempotencyKey: string },
    ["finding"],
    createFindingRecord,
  ),
  tool(
    "get_finding",
    "Read one canonical finding, including its revision, multiple rules, evidence, assessments, links and change history. Occurrences are separate records queried with list_occurrences.",
    { id: string },
    ["id"],
    getFindingRecord,
    true,
  ),
  tool(
    "list_findings",
    "List canonical findings for a target, optionally filtered by state, user verdict, closure reason, linked rule or origin. Includes findings immediately after creation; no verification gate.",
    {
      state,
      verdict: finding.verdict,
      reason: string,
      rule: string,
      run: string,
      unit: string,
    },
    [],
    listFindingRecords,
    true,
  ),
  tool(
    "update_finding",
    "Patch independent finding fields. Supply expectedRevision from get/list to prevent lost updates. Arrays replace the whole collection; entries have stable IDs, so edit/remove entries by retaining the others. null clears note, reportedAt or closure. Closing needs closure; reopening needs state:open and closure:null. Attaching commits or comments does not close or accept the finding. After completing and verifying a requested fix, explicitly set state:closed and closure:{reason:resolved,explanation:...}, alongside its work links, then read back the saved state before reporting done. Partial fixes remain open. Resolving a finding does not require resolving its occurrences; fixed statistics follow the finding itself after the grace period.",
    { ...revision, patch: entry(finding) },
    ["id", "expectedRevision", "patch"],
    updateFindingRecord,
  ),
  tool(
    "delete_finding",
    "Delete a finding, retaining an audit archive. Delete or reassign its occurrences and remove incoming supersededBy references first. Closing with a reason preserves the record for normal review history.",
    revision,
    ["id", "expectedRevision"],
    deleteFindingRecord,
  ),
  {
    ...tool(
      "create_occurrence",
      "Create one independently trackable instance of a finding. Give it a title that says where it is or which case it covers, so a reader can tell it from its siblings. Several locations can jointly describe this one defect. Captures source context when available. Its evidence, links and lifecycle are independent of the parent. Optional idempotencyKey makes retries return the existing occurrence.",
      { occurrence: entry(occurrence, ["findingId"]), prefix, idempotencyKey: string },
      ["occurrence"],
      createOccurrence,
    ),
  },
  {
    ...tool(
      "get_occurrence",
      "Read one occurrence, its locations, evidence, work links, history and revision.",
      { id: string },
      ["id"],
      getOccurrence,
      true,
    ),
  },
  {
    ...tool(
      "list_occurrences",
      "List separately stored occurrences, optionally filtered by findingId and state. A finding can stay open while some occurrences are resolved.",
      { findingId: string, state },
      [],
      listOccurrences,
      true,
    ),
  },
  {
    ...tool(
      "update_occurrence",
      "Patch one occurrence with expectedRevision. Resolve individual occurrences with state:closed and closure:{reason:resolved,explanation:...}. Link any number of commits/PRs independently. findingId can move it to another finding when evidence references remain valid. Resolving the last unresolved occurrence also resolves an open parent finding. Reopening an occurrence reopens a resolved parent. Verdict and reporting are preserved.",
      { ...revision, patch: entry(occurrence) },
      ["id", "expectedRevision", "patch"],
      updateOccurrence,
    ),
  },
  tool(
    "delete_occurrence",
    "Delete one occurrence, retaining an audit archive. Remove scoped evidence references first. Other occurrences and the parent finding are unchanged.",
    revision,
    ["id", "expectedRevision"],
    deleteOccurrence,
  ),
];
