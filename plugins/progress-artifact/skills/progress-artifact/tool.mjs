#!/usr/bin/env node
// progress-artifact page tool. Runs the renderer's own checks on a page folder before a publish.
//
//   node tool.mjs check <page-dir>   validate progress.json, every track-<letter>.json, each *.ko.json and shape files
//   node tool.mjs stamp <page-dir> <name.ko.json>...   write sourceHash into the named *.ko.json files only
//   node tool.mjs preview <page-dir> [port]   serve the folder on 127.0.0.1 the way the artifact does (UTF-8, skeleton)
//
// A *.ko.json is shown only while its sourceHash matches the English file it was translated from, so `stamp` runs
// right after a translation, and never after an English-only update. It takes the files translated this time by
// name: a copy that was not translated again keeps its old hash, so the page goes on showing English for it and
// `check` goes on saying so.
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const require = createRequire(import.meta.url);
const { validate, svgFiles } = require("./render.js");

const USAGE = "usage: node tool.mjs check <page-dir> | stamp <page-dir> <name.ko.json>... | preview <page-dir> [port]";
const [cmd, dir, ...rest] = process.argv.slice(2);
const portArg = rest[0];
if (!["check", "stamp", "preview"].includes(cmd) || !dir) {
  console.error(USAGE);
  process.exit(2);
}

if (cmd === "preview") {
  // The artifact host wraps index.html in a skeleton with a UTF-8 charset; do the same so local text reads right.
  const types = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml" };
  const skeleton = (body) => '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"></head><body>' + body + "</body></html>";
  const port = Number(portArg) || 4719;
  http.createServer((req, res) => {
    const rel = decodeURIComponent(new URL(req.url, "http://x").pathname).replace(/^\/+/, "") || "index.html";
    const full = path.resolve(dir, rel);
    if (!full.startsWith(path.resolve(dir)) || rel.includes("/") || !fs.existsSync(full)) { res.writeHead(404); res.end(); return; }
    const ext = path.extname(full);
    let body = fs.readFileSync(full);
    if (rel === "index.html") body = Buffer.from(skeleton(body.toString("utf8")));
    res.writeHead(200, { "content-type": (types[ext] || "application/octet-stream") + "; charset=utf-8", "cache-control": "no-store" });
    res.end(body);
  }).listen(port, "127.0.0.1", () => console.log(`preview: http://127.0.0.1:${port}/`));
  await new Promise(() => {}); // serve until stopped
}

const file = (name) => path.join(dir, name);
const exists = (name) => fs.existsSync(file(name));
const read = (name) => JSON.parse(fs.readFileSync(file(name), "utf8"));
const sourceHash = (name) => createHash("sha256").update(fs.readFileSync(file(name))).digest("hex").slice(0, 16);
const koFiles = () => fs.readdirSync(dir).filter((f) => f.endsWith(".ko.json"));

const enOf = (ko) => ko.replace(/\.ko\.json$/, ".json");

if (cmd === "stamp") {
  // Stamp only the copies named on the command line (the ones translated this time). Nothing is written unless
  // every name is good, so a typo cannot leave half of them stamped.
  if (!rest.length) {
    console.error("stamp: name the *.ko.json files you just translated, e.g. stamp <page-dir> track-a.ko.json");
    console.error(USAGE);
    process.exit(2);
  }
  const names = [], bad = [];
  for (const arg of rest) {
    const ko = path.basename(arg);
    if (arg !== ko && path.resolve(arg) !== path.resolve(dir, ko)) bad.push(`${arg}: not a file in ${dir}`);
    else if (!ko.endsWith(".ko.json")) bad.push(`${ko}: not a *.ko.json file`);
    else if (!exists(ko)) bad.push(`${ko}: not found in ${dir}`);
    else if (!exists(enOf(ko))) bad.push(`${ko}: no ${enOf(ko)} beside it`);
    else if (!names.includes(ko)) names.push(ko);
  }
  if (bad.length) {
    for (const b of bad) console.error(b);
    console.error("stamp: nothing was written");
    process.exit(1);
  }
  for (const ko of names) {
    const en = enOf(ko);
    const data = read(ko);
    data.sourceHash = sourceHash(en);
    fs.writeFileSync(file(ko), JSON.stringify(data, null, 2) + "\n");
    console.log(`${ko}: sourceHash ${data.sourceHash} (from ${en})`);
  }
  process.exit();
}

const problems = [];
const notes = [];
const checkedSvgs = new Set();
const load = (name) => {
  try { return read(name); } catch (e) { problems.push(`${name}: ${e.message}`); return null; }
};
const checkSet = (progress, tracks, label, only) => {
  for (const p of validate(progress, tracks)) {
    if (only && !p.startsWith("`" + only)) continue; // a Korean pass reports only its own file's problems
    problems.push(label ? `[${label}] ${p}` : p);
  }
  for (const svg of svgFiles(progress, tracks)) {
    if (checkedSvgs.has(svg)) continue; // a Korean pass checks only the svg files it adds
    checkedSvgs.add(svg);
    if (!exists(svg)) { problems.push(`${label ? `[${label}] ` : ""}${svg} is missing`); continue; }
    if (!/xmlns="http:\/\/www\.w3\.org\/2000\/svg"/.test(fs.readFileSync(file(svg), "utf8"))) {
      problems.push(`${svg}: the <svg> element needs xmlns="http://www.w3.org/2000/svg"`);
    }
  }
};

const progress = exists("progress.json") ? load("progress.json") : (problems.push("progress.json is missing"), null);
if (progress) {
  const letters = Array.isArray(progress.tracks) ? progress.tracks : [];
  const tracks = {};
  for (const l of letters) {
    const name = `track-${l}.json`;
    if (exists(name)) tracks[l] = load(name);
  }
  checkSet(progress, tracks, "");

  // Backbone 1.1.0 moved the schematic up, right after the header: a free section anchored to it now sits above the
  // sessions. A section that meant "above the timelines" (the old place) needs `after: "strip"` instead.
  const anchored = [["progress.json", progress], ...letters.map((l) => [`track-${l}.json`, tracks[l]])];
  for (const [name, d] of anchored) {
    for (const s of (d && d.sections) || []) {
      if (s.after === "shape") notes.push(`${name}: section "${s.title}" has after: "shape", which since backbone 1.1.0 is right below the diagram at the top of the page; use after: "strip" if it belongs above the timelines`);
    }
  }

  // Korean copies: each must be valid on its own (over the English rest) and fresh against its English file.
  for (const ko of koFiles()) {
    const en = ko.replace(/\.ko\.json$/, ".json");
    const data = load(ko);
    if (!data || !exists(en)) continue;
    const fresh = data.sourceHash === sourceHash(en);
    const summary = en === "progress.json" && data.layout != null;
    if (!fresh && summary) notes.push(`${ko} is a summary older than ${en}: Korean readers still see it, with a line saying the English page has changed; rewrite and stamp it when the news matters to them`);
    else if (!fresh) notes.push(`${ko} is older than ${en}: Korean readers see English for it until it is translated again and stamped`);
    if (en === "progress.json") checkSet(data, tracks, ko, "progress.json");
    else {
      const l = (en.match(/^track-([a-d])\.json$/) || [])[1];
      if (l) checkSet(progress, { ...tracks, [l]: data }, ko, en);
    }
    if (data.lang !== "ko") problems.push(`${ko}: \`lang\` must be "ko"`);
  }
  if (koFiles().length && !(progress.languages || []).includes("ko")) {
    problems.push('progress.json: Korean files exist but `languages` does not list "ko", so the page has no switch');
  }
}

for (const n of notes) console.log(`note: ${n}`);
if (problems.length) {
  for (const p of problems) console.log(`problem: ${p}`);
  console.log(`${problems.length} problem(s)`);
  process.exit(1);
}
console.log("ok");
