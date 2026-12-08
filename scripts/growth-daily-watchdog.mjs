import fs from "node:fs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

const dateFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit",
});
function madridDate(date) {
  const parts = Object.fromEntries(dateFormat.formatToParts(date).map(p => [p.type, p.value]));
  return [parts.year, parts.month, parts.day].join("-");
}
function inventoryDiff(before, after) {
  return [...after.entries()].filter(([key]) => !before.has(key)).map(([key, data]) => ({
    key, file: data.file, publishedAt: data.record.publishedAt, slugs: data.record.slugs,
  }));
}
function git(args) { return execFileSync("git", args, { encoding: "utf8", maxBuffer: 32 * 1024 * 1024 }).trim(); }
function inventory(ref) {
  const paths = git(["ls-tree", "-r", "--name-only", ref, "--", "content/growth"]).split("\n")
    .filter(p => /^content\/growth\/(?:articles|landings|incremental-articles|incremental-landings)\.json$/.test(p)
      || /^content\/growth\/daily\/[^/]+\.(?:articles|landings)\.json$/.test(p));
  const map = new Map();
  const consolidated = JSON.parse(git(["show", ref + ":content/growth/consolidations.json"]));
  const retired = new Set([...(consolidated.articles ?? []), ...(consolidated.landings ?? [])].map(r => r.key));
  for (const file of paths) {
    const records = JSON.parse(git(["show", ref + ":" + file]));
    assert.ok(Array.isArray(records), "Invalid Growth array: " + file);
    for (const record of records) {
      if (retired.has(record.key) || (file === "content/growth/articles.json" && record.key === "what-is-an-ai-employee")) continue;
      assert.ok(record.key && record.slugs?.es && record.slugs?.en, "Incomplete owner: " + file);
      assert.ok(!map.has(record.key), "Duplicate Growth key: " + record.key);
      map.set(record.key, { file, record });
    }
  }
  assert.ok(map.size, "No Growth owners in " + ref);
  return map;
}
if (process.argv.includes("--self-test")) {
  const record = (key, publishedAt) => ({ file: "fixture", record: { key, publishedAt, slugs: { es: key, en: key } } });
  assert.equal(madridDate(new Date("2026-12-03T23:15:00Z")), "2026-12-04");
  assert.equal(madridDate(new Date("2026-07-03T22:15:00Z")), "2026-07-04");
  const before = new Map([["old", record("old", "2026-12-02")]]);
  const after = new Map([["old", record("old", "2026-12-03")], ["new", record("new", "2026-12-03")]]);
  assert.deepEqual(inventoryDiff(before, after).map(r => r.key), ["new"]);
  assert.equal(inventoryDiff(before, before).length, 0);
  console.log("PASS Madrid day boundaries and new-vs-existing ownership");
  process.exit(0);
}
const today = madridDate(new Date());
const head = git(["rev-parse", "HEAD"]);
const history = git(["log", "--first-parent", "--format=%H%x09%ct", head]).split("\n");
const prior = history.map(line => line.split("\t")).find(([, timestamp]) =>
  madridDate(new Date(Number(timestamp) * 1000)) < today);
assert.ok(prior, "No prior-day main commit; use a full checkout");
const base = prior[0];
const records = inventoryDiff(inventory(base), inventory(head));
const result = { dateMadrid: today, base, head, newOwners: records.length, records };
console.log(JSON.stringify(result, null, 2));
fs.writeFileSync("growth-daily-receipt.json", JSON.stringify(result, null, 2) + "\n");
if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT,
  "base=" + base + "\nhead=" + head + "\ncount=" + records.length + "\ndate=" + today + "\n");
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,
  "## Daily Growth — " + today + " (Europe/Madrid)\n\nNew canonical owners integrated: **" + records.length
  + "**\n\n" + records.map(r => "- " + r.key + " — editorial date " + r.publishedAt).join("\n") + "\n");
