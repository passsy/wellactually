/** The persisted CRUD model. Workflow decisions belong to callers. */
import type { Anchor, Authorship, Priority, SourceContext } from "./types.mts";

export type RecordState = "open" | "closed";
export interface Closure {
  reason: "resolved" | "rejected" | "disproven" | "superseded";
  explanation: string;
  supersededBy?: string[];
}
export interface RuleLink {
  id: string;
  url?: string;
  note?: string;
}
export interface RecordLink {
  id: string;
  kind: string; // commit, pr, comment, artifact, or another caller-defined relationship
  url?: string;
  commit?: string;
  description?: string;
}
export interface EvidenceEntry {
  id: string;
  kind: "source" | "reasoning" | "test";
  polarity: "supports" | "contradicts";
  description: string;
  artifacts: string[];
  /** Omit for the shared claim; otherwise explicitly scope the evidence. */
  occurrenceIds?: string[];
}
export interface Assessment {
  id: string;
  author: string;
  authorType: "human" | "agent";
  conclusion: string;
  reason: string;
  at: string;
}
export interface RecordChange {
  at: string;
  actor: string;
  revision: number;
  patch: Record<string, unknown>;
}
export interface RecordBase {
  schemaVersion: 2;
  id: string;
  revision: number;
  /** Immutable retry identity, set only on creation. */
  creationKey?: string;
  state: RecordState;
  closure?: Closure;
  evidence: EvidenceEntry[];
  assessments: Assessment[];
  links: RecordLink[];
  createdAt: string;
  updatedAt: string;
  history: RecordChange[];
}
/**
 * One way to change the code so the finding no longer holds.
 *
 * Alternatives to each other ("iterate from index 1", "use an iterator"); where
 * the work lands is the finding's route, not part of the fix.
 */
export interface Fix {
  /** F1, F2, … within the finding, unless the caller names it. */
  id: string;
  /** Markdown with inline code or a diff fence. */
  description: string;
}
/** Where the work for a finding lands: a pull request that merges before the reviewed change, the reviewed change itself, a follow-up pull request, or an issue. */
export const ROUTES = ["before-this-change", "this-change", "follow-up-pr", "issue"] as const;
export type Route = (typeof ROUTES)[number];
export type FindingVerdict = "undecided" | "accepted" | "invalid" | "tolerated";
export interface FindingRecord extends RecordBase {
  /** User disposition, independent of investigation and resolution. */
  verdict: FindingVerdict;
  /** When the author was told; a comment link is optional and independent. */
  reportedAt?: string;
  title: string;
  description: string;
  rules: RuleLink[];
  priority: Priority;
  tags: string[];
  note?: string;
  /** Alternative fixes. Absent on findings written before fixes existed. */
  fixes?: Fix[];
  /** The id of the fix the reviewer would pick. On the finding, so there is only ever one. */
  recommendedFix?: string;
  /** The id of the fix a human, or an agent for one, chose. */
  acceptedFix?: string;
  /**
   * Where the work lands. The reviewer suggests it and a human or agent may
   * change it. Independent of the scope tags: a pre-existing defect can belong
   * in this change, and an introduced one can be worth only an issue.
   */
  route?: Route;
  origins: {
    run: string;
    source: string;
    unit: string;
    rule?: string;
    quote?: string;
  }[];
  /** Import/provenance information, never used to restrict CRUD transitions. */
  metadata: Record<string, unknown>;
}
export interface OccurrenceLocation extends Anchor {
  note?: string;
  context?: SourceContext;
  diff?: string;
  authorship?: Authorship;
}
export interface OccurrenceRecord extends RecordBase {
  findingId: string;
  /** A short headline telling this instance from its siblings: where it is or which case it covers. */
  title?: string;
  description?: string;
  locations: OccurrenceLocation[];
}
export interface OccurrenceSummary {
  updatedAt?: string;
  revisionKey?: string;
  total: number;
  open: number;
  resolved: number;
  closed: number;
}
