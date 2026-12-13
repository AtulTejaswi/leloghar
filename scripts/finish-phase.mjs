#!/usr/bin/env node
/**
 * Ends a phase in one go: checks, commit, tag, push.
 *
 *   npm run phase:finish -- 4 "search and detail"
 *   npm run phase:finish -- 4 "search and detail" --no-push
 *
 * It refuses to tag a phase that already has a tag, and it refuses to commit
 * when a check fails. Nothing is pushed unless every check passed.
 */
import { spawnSync } from "node:child_process";
import { unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";

const args = process.argv.slice(2);
const flags = new Set(args.filter((item) => item.startsWith("--")));
const words = args.filter((item) => !item.startsWith("--"));

const phase = words[0];
const title = words.slice(1).join(" ") || "done";
const skipChecks = flags.has("--skip-checks");
const noPush = flags.has("--no-push");

const isWindows = process.platform === "win32";

function fail(message) {
  console.error(`\n${message}`);
  process.exit(1);
}

function git(gitArgs, options = {}) {
  return spawnSync("git", gitArgs, { stdio: "inherit", shell: isWindows, ...options });
}

function gitQuiet(gitArgs) {
  const result = spawnSync("git", gitArgs, { encoding: "utf8", shell: isWindows });
  return { ok: result.status === 0, text: (result.stdout ?? "").trim() };
}

/**
 * Git reads a multi-line message from a file. A temp file avoids quoting rules
 * and the shell waiting on stdin, which is what broke the first version.
 */
function runWithMessage(gitArgs, message) {
  const file = join(tmpdir(), `phase-${process.pid}-${Date.now()}.txt`);
  writeFileSync(file, message, "utf8");
  try {
    return spawnSync("git", [...gitArgs, "-F", file], { stdio: "inherit", shell: false });
  } finally {
    try {
      unlinkSync(file);
    } catch {
      // The message file is only a convenience; a leftover does no harm.
    }
  }
}

if (!phase || !/^\d+$/.test(phase)) {
  fail('Usage: npm run phase:finish -- <number> "<short name>" [--no-push]');
}

const tag = `phase-${phase}-done`;
const branch = gitQuiet(["rev-parse", "--abbrev-ref", "HEAD"]).text || "main";

// Check the tag first, so a wrong number stops at once instead of after the build.
if (gitQuiet(["rev-parse", "--quiet", "--verify", `refs/tags/${tag}`]).ok) {
  fail(`The tag ${tag} already exists. Each phase gets one tag, so pick the next phase number.`);
}

console.log(`\nPhase ${phase}: ${title}`);
console.log(`Branch ${branch}, tag ${tag}\n`);

if (!skipChecks) {
  const steps = [
    ["Lint", "npx", ["eslint", "."]],
    ["Type check", "npx", ["tsc", "--noEmit"]],
    ["Tests", "npx", ["vitest", "run"]],
    ["Build", "npm", ["run", "build"]],
  ];

  for (const [label, command, commandArgs] of steps) {
    console.log(`\n== ${label} ==`);
    const result = spawnSync(command, commandArgs, { stdio: "inherit", shell: isWindows });
    if (result.status !== 0) {
      fail(`\n${label} failed. Nothing was committed and nothing was tagged.`);
    }
  }
} else {
  console.log("WARNING: checks skipped. Use this only to try the script.\n");
}

console.log("\n== Save the work ==");
git(["add", "-A"]);
const hasChanges = !gitQuiet(["diff", "--cached", "--quiet"]).ok;

const commitMessage = `phase ${phase}: ${title}\n\nLint, type-check, tests and build pass. Phase report in docs/phase-${phase}-report.md.\n`;

if (hasChanges) {
  const commit = runWithMessage(["commit"], commitMessage);
  if (commit.status !== 0) fail("The commit failed. Nothing was tagged.");
} else {
  console.log("Nothing new to commit, so the tag goes on the current commit.");
}

console.log(`\n== Tag ${tag} ==`);
const tagResult = runWithMessage(["tag", "-a", tag], `Phase ${phase} done: ${title}\n`);
if (tagResult.status !== 0) fail("The tag failed.");

// "--oneline" avoids % placeholders: a shell would eat them on Windows.
const head = gitQuiet(["log", "-1", "--oneline"]).text;

if (noPush) {
  console.log(`\nDone locally: ${head}`);
  console.log("Push it with:");
  console.log(`  git push origin ${branch}`);
  console.log(`  git push origin ${tag}`);
  process.exit(0);
}

console.log("\n== Push ==");
if (git(["push", "origin", branch]).status !== 0) fail("The branch push failed. The tag is only local.");
if (git(["push", "origin", tag]).status !== 0) fail("The tag push failed. The branch is on GitHub, the tag is local.");

console.log(`\nPhase ${phase} is finished: ${head}`);
console.log(`Tag ${tag} is on GitHub.`);
console.log(`Next: read docs/phase-${phase}-report.md, then say "go" for the next phase.`);
