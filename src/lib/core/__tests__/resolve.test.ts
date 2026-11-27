import { describe, expect, it } from "vitest";
import { newestVersion, replacedIds, resolveVersions, type Relation } from "../resolve";

const docs = new Map(["a", "b", "c", "x"].map((id) => [id, { id }]));
const chain: Relation[] = [
  { old_doc_id: "a", new_doc_id: "b", confidence: 0.9 },
  { old_doc_id: "b", new_doc_id: "c", confidence: 0.9 },
];

describe("resolve", () => {
  it("follows a chain of replacements to the newest doc", () => {
    expect(newestVersion("a", chain)).toBe("c");
    expect(replacedIds("c", chain).sort()).toEqual(["a", "b"]);
  });
  it("ignores weak links and survives cycles", () => {
    expect(newestVersion("a", [{ old_doc_id: "a", new_doc_id: "b", confidence: 0.3 }])).toBe("a");
    const cycle: Relation[] = [
      { old_doc_id: "a", new_doc_id: "b", confidence: 0.9 },
      { old_doc_id: "b", new_doc_id: "a", confidence: 0.9 },
    ];
    expect(["a", "b"]).toContain(newestVersion("a", cycle));
  });
  it("puts the newest version first and flags replaced ones", () => {
    const r = resolveVersions(["a", "x"], docs, chain);
    expect(r.map((d) => [d.doc.id, d.superseded])).toEqual([
      ["c", false],
      ["b", true],
      ["a", true],
      ["x", false],
    ]);
    expect(r[1]?.replacedBy).toBe("c");
  });
});
