import { describe, expect, it } from "vitest";
import { referenceWritingEvidence } from "@/lib/reference-writing";

describe("Original spoken language as writing evidence", () => {
  it("uses the first selected available transcript as the language anchor", () => {
    const evidence = referenceWritingEvidence([
      { id: "summary", transcript: null },
      { id: "spoken-first", transcript: "Okay, here's what happened." },
      { id: "spoken-second", transcript: "So I tried something different." },
    ]);
    expect(evidence.languageAnchor?.id).toBe("spoken-first");
    expect(evidence.spokenReferences.map((ref) => ref.id)).toEqual(["spoken-first", "spoken-second"]);
  });
  it("does not use generated analysis or empty transcripts as original wording", () => {
    const evidence = referenceWritingEvidence([{ id: "inferred", transcript: "  ", analysis: { phrasing: "Conversational" } }]);
    expect(evidence.languageAnchor).toBeNull();
    expect(evidence.spokenReferences).toHaveLength(0);
    expect(evidence.analysisOnlyReferences.map((ref) => ref.id)).toEqual(["inferred"]);
  });
});