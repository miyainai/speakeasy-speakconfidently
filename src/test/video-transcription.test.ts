import { describe, expect, it, vi } from "vitest";
import { allowedVideoResource, fetchVideoResource, readTranscriptStream } from "@/lib/video-transcription.server";

describe("Full spoken transcript retrieval", () => {
  it("rejects arbitrary audio hosts and deceptive platform URLs", () => {
    expect(allowedVideoResource("https://localhost/audio.mp3")).toBe(false);
    expect(allowedVideoResource("https://tiktok.com.attacker.com/audio.mp3")).toBe(false);
    expect(allowedVideoResource("https://user:pass@cdninstagram.com/audio.mp3")).toBe(false);
    expect(allowedVideoResource("https://v16.tiktokcdn.com/audio.mp3")).toBe(true);
  });
  it("never follows media redirects outside approved hosts", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(null, { status: 302, headers: { location: "https://127.0.0.1/private" } }));
    expect(await fetchVideoResource("https://v16.tiktokcdn.com/a.mp3", 100, fetcher)).toBeNull();
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it("rejects oversized media even without content-length", async () => {
    expect(await fetchVideoResource("https://v16.tiktokcdn.com/a.mp3", 3, vi.fn().mockResolvedValue(new Response("1234")))).toBeNull();
  });
  it("retains the complete spoken text across split streaming frames", async () => {
    const chunks = ['data: {"type":"transcript.text.del', 'ta","delta":"Hello "}\n\ndata: {"type":"transcript.text.delta","delta":"camera"}\n\n', 'data: {"type":"transcript.text.done","text":"Hello camera. This is the complete spoken transcript."}\n\n'];
    const stream = new ReadableStream({ start(controller) { chunks.forEach(c => controller.enqueue(new TextEncoder().encode(c))); controller.close(); } });
    expect(await readTranscriptStream(new Response(stream))).toBe("Hello camera. This is the complete spoken transcript.");
  });
  it("does not save partial text when transcription never completes", async () => {
    await expect(readTranscriptStream(new Response('data: {"type":"transcript.text.delta","delta":"partial words"}\n\n'))).rejects.toThrow("did not finish");
  });
});