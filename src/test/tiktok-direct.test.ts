import { describe, expect, it, vi } from "vitest";
import { captionText, isTikTokUrl, readTikTokWithFallback } from "@/lib/tiktok-direct.server";

const url = "https://www.tiktok.com/@creator/video/123";
const html = (subtitles = true) => `<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__">${JSON.stringify({ __DEFAULT_SCOPE__: { "webapp.video-detail": { itemInfo: { itemStruct: {
  id: "123", desc: "An opening hook", author: { uniqueId: "creator" }, stats: { playCount: 1234, diggCount: 56 },
  video: { duration: 120, subtitleInfos: subtitles ? [{ LanguageCodeName: "eng-US", Url: "https://www.tiktok.com/captions.vtt" }] : [] },
} } } } })}</script>`;

describe("Direct TikTok imports", () => {
  it("uses public transcript and metrics without paying for Apify", async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(new Response(html())).mockResolvedValueOnce(new Response("WEBVTT\n\n1\n00:00:00.000 --> 00:00:02.000\nHello camera"));
    const fallback = vi.fn();
    const result = await readTikTokWithFallback(url, fallback, fetcher);
    expect(result?.transcript).toBe("Hello camera");
    expect(result?.views).toBe(1234);
    expect(result?.likes).toBe(56);
    expect(result?.duration_seconds).toBe(120);
    expect(fallback).not.toHaveBeenCalled();
  });
  it("uses Apify once when direct captions are unavailable", async () => {
    const fallback = vi.fn().mockResolvedValue(null);
    const result = await readTikTokWithFallback(url, fallback, vi.fn().mockResolvedValue(new Response(html(false))));
    expect(fallback).toHaveBeenCalledTimes(1);
    expect(result?.caption).toBe("An opening hook");
  });
  it("uses Apify once when TikTok blocks direct access", async () => {
    const fallback = vi.fn().mockResolvedValue(null);
    await readTikTokWithFallback(url, fallback, vi.fn().mockResolvedValue(new Response("blocked", { status: 403 })));
    expect(fallback).toHaveBeenCalledTimes(1);
  });
  it("retains accessible direct video audio when the scraper fails", async () => {
    const page = html(false).replace('"duration":120', '"downloadAddr":"https://v16.tiktokcdn.com/video.mp4","duration":120');
    const result = await readTikTokWithFallback(url, vi.fn().mockRejectedValue(new Error("blocked")), vi.fn().mockResolvedValue(new Response(page)));
    expect(result?.mediaUrl).toBe("https://v16.tiktokcdn.com/video.mp4");
    expect(result?.transcript).toBe("");
  });
  it("does not fetch redirects outside TikTok", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(null, { status: 302, headers: { location: "https://localhost/private" } }));
    await readTikTokWithFallback(url, vi.fn().mockResolvedValue(null), fetcher);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(isTikTokUrl("https://www.tiktok.com.attacker.com/video/123")).toBe(false);
    expect(isTikTokUrl("http://www.tiktok.com/video/123")).toBe(false);
  });
  it("keeps caption speech but removes cue timing and markup", () => {
    expect(captionText("WEBVTT\n1\n00:00 --> 00:02\n<b>Hello</b> &amp; welcome")).toBe("Hello & welcome");
  });
});