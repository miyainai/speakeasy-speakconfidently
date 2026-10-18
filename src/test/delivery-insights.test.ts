import { describe, expect, it } from "vitest";
import { deliveryInsights, selectInsightVideos, scrollPixelsPerSecond } from "@/lib/delivery-insights";

const video = (id: string, category: string, style: string, words = 180) => ({
  id, category, style, transcript: Array(words).fill("word").join(" "), duration_seconds: 60, analysis: {},
});

describe("Insight-driven delivery", () => {
  it("uses only explicitly selected references across categories, in selection order", () => {
    const refs = selectInsightVideos([video("auto", "tech", "tutorial"), video("chosen", "beauty", "storytime"), video("second", "career", "list")], "tech", "tutorial", ["second", "chosen", "second"]);
    expect(refs.map((ref) => ref.id)).toEqual(["second", "chosen"]);
  });

  it("derives new script pace from selected references rather than automatic category references", () => {
    const refs = selectInsightVideos([video("auto", "tech", "tutorial", 100), video("chosen", "beauty", "storytime", 220)], "tech", "tutorial", ["chosen"]);
    expect(deliveryInsights(refs)).toEqual({ wpm: 220, measuredCount: 1 });
  });

  it("uses the selected category and prefers the selected script style", () => {
    const refs = selectInsightVideos([video("other", "beauty", "tutorial"), video("story", "tech", "storytime"), video("match", "tech", "tutorial")], "tech", "tutorial");
    expect(refs.map((ref) => ref.id)).toEqual(["match", "story"]);
  });

  it("uses transcript-backed category pace instead of the fixed script pace", () => {
    expect(deliveryInsights([video("a", "tech", "tutorial", 180), video("b", "tech", "tutorial", 200)]))
      .toEqual({ wpm: 190, measuredCount: 2 });
  });

  it("does not treat an inferred pace without a transcript as measured", () => {
    expect(deliveryInsights([{ ...video("a", "tech", "tutorial"), transcript: null, analysis: { wpm: 240 } }]))
      .toEqual({ wpm: 150, measuredCount: 0 });
  });

  it("matches scrolling to words per minute even when larger text changes height", () => {
    expect(scrollPixelsPerSecond(180, 900, 300)).toBe(9);
    expect(scrollPixelsPerSecond(180, 1800, 300)).toBe(18);
  });
});