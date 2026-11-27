#!/usr/bin/env node
/**
 * Evaluation runner (no dependencies).
 *   node scripts/eval.mjs https://<your-app>.lovable.app [--limit 40] [--khoa 2024] [--ct dai_tra]
 * Reads eval/testset.csv, calls /api/ask for each question, writes eval/results.csv and
 * prints a summary per question type. Fill "Đáp án chuẩn" and "URL nguồn xác minh" in the
 * test set to get source-hit numbers; grade answer correctness by hand in results.csv.
 */
import { readFileSync, writeFileSync } from "node:fs";

const args = process.argv.slice(2);
const base = (args.find((a) => a.startsWith("http")) ?? process.env.USBOT_URL ?? "").replace(/\/$/, "");
const opt = (name, def) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : def;
};
if (!base) {
  console.error("Usage: node scripts/eval.mjs <base-url> [--limit N] [--khoa 2024] [--ct dai_tra]");
  process.exit(1);
}
const limit = Number(opt("limit", "1000"));
const khoa = Number(opt("khoa", "2024"));
const ct = opt("ct", "dai_tra");

function parseCsv(text) {
  const rows = [];
  let row = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else if (c !== "\r") cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows.filter((r) => r.length > 1);
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])));
}
const csvCell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;

const tests = parseCsv(readFileSync("eval/testset.csv", "utf8").replace(/^﻿/, "")).slice(0, limit);
const REFUSE_TYPE = "Ngoài phạm vi / phải từ chối";
const out = [];
for (const t of tests) {
  const t0 = Date.now();
  let r;
  try {
    const res = await fetch(`${base}/api/ask`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: t["Câu hỏi"], khoa, ct }),
    });
    r = await res.json();
  } catch (e) {
    r = { status: "error", answer: String(e), citations: [] };
  }
  const gold = (t["URL nguồn xác minh"] || "").split(/\s+/).filter(Boolean);
  const cited = (r.citations ?? []).filter((c) => !c.superseded).map((c) => c.url);
  const sourceHit = gold.length ? cited.some((u) => gold.some((g) => u.startsWith(g) || g.startsWith(u))) : "";
  const isRefuseType = t["Loại"] === REFUSE_TYPE;
  const behaviourOk = isRefuseType ? ["refused", "not_found", "not_applicable"].includes(r.status) : r.status === "answered";
  out.push({
    id: t.ID, type: t["Loại"], question: t["Câu hỏi"], status: r.status ?? r.error, answer: r.answer ?? r.error,
    cited: cited.join(" "), superseded_notes: (r.superseded_notes ?? []).length, source_hit: sourceHit,
    behaviour_ok: behaviourOk, latency_ms: Date.now() - t0, correct_0_1_2: "",
  });
  process.stdout.write(`${t.ID} ${r.status}\n`);
}
const cols = Object.keys(out[0] ?? { id: "" });
writeFileSync("eval/results.csv", [cols.join(","), ...out.map((o) => cols.map((c) => csvCell(o[c])).join(","))].join("\n"));

const byType = {};
for (const o of out) {
  const s = (byType[o.type] ??= { n: 0, behaviour: 0, hits: 0, gold: 0, lat: [] });
  s.n++; if (o.behaviour_ok) s.behaviour++;
  if (o.source_hit !== "") { s.gold++; if (o.source_hit) s.hits++; }
  s.lat.push(o.latency_ms);
}
const median = (a) => a.sort((x, y) => x - y)[Math.floor(a.length / 2)] ?? 0;
console.log("\n| Loại | Số câu | Hành vi đúng | Trích đúng nguồn | Độ trễ trung vị (s) |\n|---|---|---|---|---|");
for (const [type, s] of Object.entries(byType)) {
  console.log(`| ${type} | ${s.n} | ${Math.round((100 * s.behaviour) / s.n)}% | ${s.gold ? `${Math.round((100 * s.hits) / s.gold)}% (${s.gold})` : "chưa có URL chuẩn"} | ${(median(s.lat) / 1000).toFixed(1)} |`);
}
console.log("\nĐã ghi eval/results.csv — chấm cột correct_0_1_2 bằng tay (0 sai, 1 đúng một phần, 2 đúng).");
