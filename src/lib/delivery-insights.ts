export type InsightVideo = {
  id: string;
  category?: string | null;
  style: string | null;
  analysis: unknown;
  transcript?: string | null;
  duration_seconds: number;
};

export function selectInsightVideos<T extends InsightVideo>(videos: T[], category: string, style: string, selectedIds: string[] = []): T[] {
  if (selectedIds.length) {
    return [...new Set(selectedIds)].flatMap((id) => {
      const video = videos.find((item) => item.id === id);
      return video ? [video] : [];
    });
  }
  const categoryVideos = videos.filter((video) => video.category === category);
  return [
    ...categoryVideos.filter((video) => video.style === style),
    ...categoryVideos.filter((video) => video.style !== style),
  ].slice(0, 4);
}

export function spokenWordCount(body: string): number {
  return body.replace(/\[[^\]]+\]/g, " ").split(/\s+/).filter(Boolean).length;
}

export function deliveryInsights(videos: InsightVideo[]) {
  const measured = videos.flatMap((video) => {
    // Only use transcript-backed pace; an inferred analysis is not a measurement.
    if (!video.transcript?.trim() || video.duration_seconds <= 0) return [];
    const wpm = spokenWordCount(video.transcript) * 60 / video.duration_seconds;
    return Number.isFinite(wpm) && wpm >= 60 && wpm <= 300 ? [wpm] : [];
  }).sort((a, b) => a - b);
  const middle = Math.floor(measured.length / 2);
  const median = measured.length % 2 ? measured[middle] : ((measured[middle - 1] ?? 0) + (measured[middle] ?? 0)) / 2;
  return { wpm: measured.length ? Math.round(median ?? 150) : 150, measuredCount: measured.length };
}

export function scrollPixelsPerSecond(wpm: number, spokenHeight: number, words: number): number {
  return words > 0 ? (wpm / 60) * (spokenHeight / words) : 0;
}