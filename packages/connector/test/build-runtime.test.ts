import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, expect, test } from "vitest";

// The release version reaches the bundle only through an esbuild plugin that recognises the connector's manifest by path.
// When that stops matching, the bundle silently keeps the version checked into package.json, as 0.14.0 shipped as 0.13.2.
const { buildRuntime } = await import(new URL("../../../scripts/build-runtime.mjs", import.meta.url).href);
const repo = path.resolve(import.meta.dirname, "../../..");
const version = "0.0.0-injection-test";
if (!fs.existsSync(path.join(repo, "packages/review-inbox/web/dist"))) {
  throw new Error("build-runtime.test.ts packages the review inbox's web build: run `npm run build` first.");
}

const directories: string[] = [];
afterEach(() => directories.splice(0).forEach((directory) => fs.rmSync(directory, { recursive: true, force: true })));
const temporary = () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "build-runtime-"));
  directories.push(directory);
  return directory;
};

const roots: [string, () => string][] = [
  ["the repository", () => repo],
  ["a relative path to the repository", () => path.relative(process.cwd(), repo) || "."],
  ["a symlink to the repository", () => {
    const link = path.join(temporary(), "repo");
    // A junction on Windows needs no extra privileges; elsewhere the type is ignored and this is a plain symlink.
    fs.symlinkSync(repo, link, "junction");
    return link;
  }],
];

test.each(roots)("bundles the release version when built from %s", async (_name, root) => {
  const destination = temporary();
  await buildRuntime(root(), destination, version);
  // Both bundles that read the manifest: the command, whose MCP server and update notice report it, and the hook.
  for (const bundle of ["wellactually.mjs", "wellactually-hook.mjs"]) {
    const text = fs.readFileSync(path.join(destination, "dist", bundle), "utf8");
    expect(text.includes(`version: "${version}"`), `${bundle} carries version ${version}`).toBe(true);
  }
}, 60_000);
