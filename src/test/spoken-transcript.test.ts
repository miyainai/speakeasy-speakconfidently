import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/video-transcription.server", () => ({ transcribeVideoAudio: vi.fn(), fetchVideoResource: vi.fn() }));
import { transcribeVideoAudio } from "@/lib/video-transcription.server";
import { retrieveSpokenTranscript } from "@/lib/trends.server";

const video = { platform: "instagram", title: "Creator caption", creator: null, url: "https://www.instagram.com/reel/example/", views: 100, likes: 10, duration_seconds: 114, caption: "This is a caption, not spoken words.", transcript: "" };
describe("Video import speech evidence", () => {
  it("transcribes video audio when spoken subtitles are absent", async () => {
    vi.mocked(transcribeVideoAudio).mockResolvedValueOnce("Amazing. Let me walk you through homework. Time for homework at Harvard.");
    const result = await retrieveSpokenTranscript({ ...video, mediaUrl: "https://cdninstagram.com/video.mp4" });
    expect(result.transcript).toBe("Amazing. Let me walk you through homework. Time for homework at Harvard.");
    expect(result.transcriptSource).toBe("audio");
  });
  it("never converts a creator caption into a spoken transcript", async () => {
    const result = await retrieveSpokenTranscript(video);
    expect(result.transcript).toBe("");
    expect(result.transcriptWarning).toContain("no subtitles or accessible video audio");
  });
  it("preserves complete subtitle text instead of replacing it with generated text", async () => {
    const result = await retrieveSpokenTranscript({ ...video, transcript: "Actual original spoken words." });
    expect(result.transcript).toBe("Actual original spoken words.");
    expect(result.transcriptSource).toBe("subtitles");
  });
  it("reports blocked audio without using the caption as speech", async () => {
    vi.mocked(transcribeVideoAudio).mockRejectedValueOnce(new Error("Audio is blocked"));
    const result = await retrieveSpokenTranscript({ ...video, mediaUrl: "https://cdninstagram.com/video.mp4" });
    expect(result.transcript).toBe("");
    expect(result.transcriptWarning).toBe("Audio is blocked");
  });
});