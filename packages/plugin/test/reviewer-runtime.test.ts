import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, test } from "vitest";
import { z } from "zod";
import { fileURLToPath } from "node:url";
import { reviewerAccess, reviewerRecordTools, runReviewer, runWorkerPool, claudeWorkerArgs, unsavedFindings } from "../skills/review/scripts/reviewer-runtime.ts";
import { claimReviewSession, getReviewSession } from "../../review-inbox/queues.mts";

describe("reviewer capability boundary", () => {
  test.each(["codex", "claude"] as const)("%s pool recovers crashes and never replays safeguard blocks", async (provider) => {
   for (const rejection of [null, "This content was flagged for possible cybersecurity risk", "Permission for this action was denied by the Claude Code auto mode classifier. Reason: [Create Unsafe Agents]", "The tool use was rejected. STOP and wait for the user."]) {
    const blocked = rejection !== null;
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wa-pool-test-")), source = path.join(dir, "project"), bin = path.join(dir, "bin");
    fs.mkdirSync(source); fs.mkdirSync(bin);
    const session = claimReviewSession({ repo: source, target: "test", run: "r", sets: [{ id: "all", principles: [] }] }, source);
    fs.writeFileSync(path.join(dir, "tracking.json"), JSON.stringify({ repo: source, target: "test", session: session.id }));
    fs.writeFileSync(path.join(dir, "plan.json"), JSON.stringify({ root: source }));
    fs.writeFileSync(path.join(dir, "jobs.json"), JSON.stringify([{ id: "one", queue: "all", set: null, parts: [], principles: [] }]));
    fs.mkdirSync(path.join(dir, "agents/reviewer-one"), { recursive: true });
    fs.writeFileSync(path.join(dir, "agents/reviewer-one/INSTRUCTIONS.md"), "Test worker");
    const module = fileURLToPath(new URL("../../review-inbox/queues.mts", import.meta.url));
    const stub = `#!${process.execPath}\nimport fs from 'node:fs';import {claimReviewWork,completeReviewWork} from ${JSON.stringify(module)};let args=JSON.parse(fs.readFileSync('tracking.json'));args={...args,queue:'all',worker:'one'};const attempt=fs.existsSync('attempt')?Number(fs.readFileSync('attempt','utf8'))+1:1;fs.writeFileSync('attempt',String(attempt));let next=claimReviewWork(args,args.repo);if(attempt===1){console.log(JSON.stringify({type:'error',message:${JSON.stringify(rejection ?? "Temporary provider connection lost")}}));process.exit(1);}while(next.state==='claimed'){completeReviewWork({...args,item:next.work.id,claim:next.work.claim.token,result:{findings:[],investigation:{status:'complete',reason:'Source traced',questions:[{question:'Contract?',answer:'Satisfied',evidence:['file:1']}],limits:[]}}},args.repo);next=claimReviewWork(args,args.repo);}console.log(JSON.stringify({type:'item.completed',item:{type:'mcp_tool_call',tool:'claim_review_work',status:'completed',result:{content:[{type:'text',text:JSON.stringify(next)}]}}}));\n`;
    const claudeTail = `console.log(JSON.stringify({type:'assistant',message:{content:[{type:'tool_use',id:'claim',name:'mcp__review__claim_review_work',input:{}}]}}));console.log(JSON.stringify({type:'user',message:{content:[{type:'tool_result',tool_use_id:'claim',content:JSON.stringify(next)}]}}));console.log(JSON.stringify({type:'result',is_error:false,usage:{output_tokens:10}}));`;
    const executable = provider === "claude" ? stub.slice(0, stub.indexOf("console.log(JSON.stringify({type:'item.completed'")) + claudeTail : stub;
    fs.writeFileSync(path.join(bin, provider), executable, { mode: 0o755 });
    const previous = process.env.PATH; process.env.PATH = bin + path.delimiter + previous;
    try {
      expect(await runWorkerPool(dir, "/unused-script", "test", "medium", false, "workspace-write", provider)).toBe(blocked ? 1 : 0);
      expect(Number(fs.readFileSync(path.join(dir, "attempt"), "utf8"))).toBe(blocked ? 1 : 2);
      const item = getReviewSession({ ...JSON.parse(fs.readFileSync(path.join(dir, "tracking.json"), "utf8")) }, source).queues[0]!.items[0]!;
      expect(Boolean(item.blocked)).toBe(blocked); expect(Boolean(item.completed)).toBe(!blocked);
      if (blocked) { expect(await runWorkerPool(dir, "/unused-script", "test", "medium", false, "workspace-write", provider)).toBe(1); expect(Number(fs.readFileSync(path.join(dir, "attempt"), "utf8"))).toBe(1); }
    } finally { process.env.PATH = previous; }
   }
  }, 20000);
  test("a CLI that the host sandbox keeps from starting is not replaced", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wa-pool-sandbox-")), source = path.join(dir, "project"), bin = path.join(dir, "bin");
    fs.mkdirSync(source); fs.mkdirSync(bin);
    const session = claimReviewSession({ repo: source, target: "test", run: "r", sets: [{ id: "all", principles: [] }] }, source);
    fs.writeFileSync(path.join(dir, "tracking.json"), JSON.stringify({ repo: source, target: "test", session: session.id }));
    fs.writeFileSync(path.join(dir, "plan.json"), JSON.stringify({ root: source }));
    fs.writeFileSync(path.join(dir, "jobs.json"), JSON.stringify([{ id: "one", queue: "all", set: null, parts: [], principles: [] }]));
    fs.mkdirSync(path.join(dir, "agents/reviewer-one"), { recursive: true });
    fs.writeFileSync(path.join(dir, "agents/reviewer-one/INSTRUCTIONS.md"), "Test worker");
    // What a nested `codex exec` prints inside Codex's workspace sandbox.
    fs.writeFileSync(path.join(bin, "codex"), `#!${process.execPath}\nimport fs from 'node:fs';fs.appendFileSync('attempt','x');console.error('Error: failed to initialize in-process app-server client: Operation not permitted (os error 1)');process.exit(1);\n`, { mode: 0o755 });
    const previous = process.env.PATH; process.env.PATH = bin + path.delimiter + previous;
    try {
      expect(await runWorkerPool(dir, "/unused-script", "test", "medium")).toBe(1);
      expect(fs.readFileSync(path.join(dir, "attempt"), "utf8")).toBe("x");
      expect(getReviewSession({ repo: source, target: "test", session: session.id }, source).queues[0]!.items[0]!.blocked).toBeFalsy();
    } finally { process.env.PATH = previous; }
  });
  test("Claude restricts reviewers and requires native agents for all proof policies", () => {
    const args = claudeWorkerArgs("script", "/review", "one", "opus", "medium", "prompt", false, "workspace-write");
    expect(args[args.indexOf("--tools") + 1]).toBe("");
    expect(args).toContain("--strict-mcp-config");
    expect(args[args.indexOf("--settings") + 1]).toContain('"disableAllHooks":true');
    for (const policy of ["workspace-write", "danger-full-access"])
      expect(() => claudeWorkerArgs("script", "/review", "one", "opus", "medium", "prompt", true, policy)).toThrow("native Agent tool");
  });
  test("Claude CLI proof pools fail before reading assignments or launching workers", async () => {
    await expect(runWorkerPool("/missing-review", "/unused", "opus", "medium", true, "danger-full-access", "claude")).rejects.toThrow("native Agent tool");
  });
  test("permits source inspection and assigned coverage but rejects other locations and principles", () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "reviewer-boundary-"));
    const source = path.join(root, "source");
    const review = path.join(root, "review");
    fs.mkdirSync(source); fs.mkdirSync(review);
    fs.writeFileSync(path.join(source, "code.rs"), "hello\nworld\n");
    fs.mkdirSync(path.join(source, ".well-actually"));
    fs.writeFileSync(path.join(source, ".well-actually", "secret"), "hidden");
    fs.writeFileSync(path.join(review, "plan.json"), JSON.stringify({ root: source, target: {}, principles: [] }));
    fs.writeFileSync(path.join(review, "jobs.json"), JSON.stringify([{ id: "all", principles: [], parts: [] }]));
    fs.writeFileSync(path.join(review, "tracking.json"), JSON.stringify({ target: "local", run: "r" }));
    fs.writeFileSync(path.join(review, "sets.json"), JSON.stringify({ sets: [] }));
    const access = reviewerAccess(review, "all");
    expect(access.read("code.rs", 2, 1)).toBe("2: world");
    expect(access.read("sets.json")).toContain('"sets"');
    const alias = path.join(root, "review-alias"); fs.symlinkSync(review, alias);
    expect(access.read(path.join(alias, "sets.json"))).toContain('"sets"');
    fs.writeFileSync(path.join(root, "unassigned.txt"), "private");
    expect(() => access.read("../unassigned.txt")).toThrow();
    expect(() => access.read(".well-actually/secret")).toThrow();
    expect(() => access.before("../../outside")).toThrow();
    expect(() => access.principle("skipped/rule")).toThrow("not claimed");
    expect(() => access.recordTool("create_finding",{finding:{title:"Unassigned",rules:[{id:"skipped/rule"}]},idempotencyKey:"unassigned"})).toThrow("unassigned");
    expect(() => access.verdict({ job: "other" })).toThrow();
    fs.symlinkSync(path.join(source, "code.rs"), path.join(source, "escape"));
    expect(access.read("escape")).toContain("hello");
    fs.symlinkSync(path.join(review, "plan.json"), path.join(source, "outside"));
    expect(() => access.read("outside")).toThrow();
    expect(access.verdict({ job: "all", verdicts: [], outside: [] })).toBe("Coverage saved");
    expect(fs.existsSync(path.join(review, "verdicts/all.json"))).toBe(true);
  });
  test("a read that stops before the end of a file says where to read on", () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "reviewer-read-"));
    const source = path.join(root, "source"), review = path.join(root, "review");
    fs.mkdirSync(source); fs.mkdirSync(path.join(review, "agents/reviewer-all"), { recursive: true });
    fs.writeFileSync(path.join(review, "plan.json"), JSON.stringify({ root: source, target: {}, principles: [] }));
    fs.writeFileSync(path.join(review, "jobs.json"), JSON.stringify([{ id: "all", principles: [], parts: [] }]));
    fs.writeFileSync(path.join(review, "tracking.json"), JSON.stringify({ target: "local", run: "r" }));
    // Longer than the default count, as generated instructions are.
    fs.writeFileSync(path.join(review, "agents/reviewer-all/INSTRUCTIONS.md"), Array.from({ length: 235 }, (_, i) => `line ${i + 1}`).join("\n") + "\n");
    const access = reviewerAccess(review, "all");
    const first = access.read("agents/reviewer-all/INSTRUCTIONS.md").split("\n");
    expect(first.slice(-2)).toEqual(["200: line 200", "[Lines 1-200 of 235. Read on with start 201.]"]);
    expect(access.read("agents/reviewer-all/INSTRUCTIONS.md", 201).split("\n").at(-2)).toBe("235: line 235");
    expect(access.read("agents/reviewer-all/INSTRUCTIONS.md", 201)).not.toContain("Read on");
  });
  test("the gateway declares the finding fields a reviewer would otherwise guess", () => {
    const create = z.object({ ...reviewerRecordTools().find(([name]) => name === "create_finding")![1] } as Record<string, z.ZodType>);
    const finding = { title: "T", description: "D", rules: [{ id: "passsy/a-rule" }], tags: ["introduced"], fixes: [{ description: "Do X" }], recommendedFix: "F1", route: "this-change", evidence: [{ kind: "source", polarity: "supports", description: "x", artifacts: [] }] };
    expect(create.safeParse({ finding: { ...finding, priority: "p2" }, idempotencyKey: "source:1" }).success).toBe(true);
    const rejected = create.safeParse({ finding: { ...finding, priority: "P2" }, idempotencyKey: "source:1" });
    expect(rejected.error!.issues.map(issue => issue.path.join("."))).toEqual(["finding.priority"]);
    expect(create.safeParse({ finding: { ...finding, fixes: ["Do X"] }, idempotencyKey: "source:1" }).success).toBe(false);
    expect(JSON.stringify(z.toJSONSchema(create))).toContain("Id of the fix you would pick");
  });
  test("a rejected create_finding keeps its arguments, and completing the item without saving it is reported", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wa-unsaved-")), source = path.join(dir, "project"), bin = path.join(dir, "bin");
    fs.mkdirSync(source); fs.mkdirSync(bin);
    fs.writeFileSync(path.join(dir, "tracking.json"), JSON.stringify({ repo: source, target: "test", session: "s" }));
    fs.writeFileSync(path.join(dir, "plan.json"), JSON.stringify({ root: source }));
    fs.writeFileSync(path.join(dir, "jobs.json"), JSON.stringify([{ id: "one", queue: "all", set: null, parts: [], principles: [] }]));
    fs.mkdirSync(path.join(dir, "agents/reviewer-one"), { recursive: true });
    fs.writeFileSync(path.join(dir, "agents/reviewer-one/INSTRUCTIONS.md"), "Test worker");
    const call = (tool: string, args: unknown, error?: string) => ({ type: "item.completed", item: { type: "mcp_tool_call", tool, server: "review", arguments: args, status: error ? "failed" : "completed", result: { isError: Boolean(error), content: [{ type: "text", text: error ?? "{}" }] } } });
    const lost = { finding: { title: "Lost", recommendedFix: "Use the shared button" }, idempotencyKey: "source:1" };
    const events = [
      // Saved on the retry: not lost.
      call("create_finding", { finding: { title: "Kept", priority: "P2" }, idempotencyKey: "a:1" }, "priority must be one of p0, p1, p2, p3, p4"),
      call("create_finding", { finding: { title: "Kept", priority: "p2" }, idempotencyKey: "a:1" }),
      call("complete_review_work", { item: "passsy/a-rule", claim: "t", result: {} }),
      // Given up on: the item is complete and the finding is nowhere.
      call("create_finding", lost, 'Invalid record id in recommendedFix: "Use the shared button"'),
      call("complete_review_work", { item: "source", claim: "t", result: {} }),
    ];
    fs.writeFileSync(path.join(bin, "codex"), `#!${process.execPath}\nfor (const event of ${JSON.stringify(events)}) console.log(JSON.stringify(event));\n`, { mode: 0o755 });
    const previous = process.env.PATH; process.env.PATH = bin + path.delimiter + previous;
    try { await runReviewer(dir, "one", "/unused-script", "test", "medium"); } finally { process.env.PATH = previous; }
    const audit = fs.readFileSync(path.join(dir, "agents/reviewer-one/tool-audit.jsonl"), "utf8").trim().split("\n").map(line => JSON.parse(line));
    expect(audit.map(event => event.arguments)).toEqual([events[0]!.item.arguments, undefined, undefined, lost, undefined]);
    expect(unsavedFindings(dir)).toEqual([
      'reviewer-one completed source after 1 rejected create_finding call and saved no finding afterwards. Last error: Invalid record id in recommendedFix: "Use the shared button". The rejected arguments are in agents/reviewer-one/tool-audit.jsonl',
    ]);
  });
  test("searches source without rg on the PATH", () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "reviewer-search-"));
    const source = path.join(root, "source"), review = path.join(root, "review");
    fs.mkdirSync(path.join(source, "node_modules"), { recursive: true }); fs.mkdirSync(review);
    fs.writeFileSync(path.join(source, "code.rs"), "hello\nworld\n");
    fs.writeFileSync(path.join(source, "node_modules", "dep.rs"), "world\n");
    fs.writeFileSync(path.join(review, "plan.json"), JSON.stringify({ root: source, target: {}, principles: [] }));
    fs.writeFileSync(path.join(review, "jobs.json"), JSON.stringify([{ id: "all", principles: [], parts: [] }]));
    fs.writeFileSync(path.join(review, "tracking.json"), JSON.stringify({ target: "local", run: "r" }));
    const access = reviewerAccess(review, "all");
    const previous = process.env.PATH; process.env.PATH = path.join(root, "no-bin");
    try {
      expect(access.search("world")).toBe(`${fs.realpathSync(source)}/code.rs:2:world`);
      expect(access.search("absent")).toBe("No matches");
    } finally { process.env.PATH = previous; }
  });
});
