import { createLovableAiGatewayRunIdFetch } from "./ai/run-id.server";

const MAX_MEDIA_BYTES = 24_000_000;
const DOMAINS = ["tiktok.com", "tiktokcdn.com", "tiktokcdn-us.com", "byteoversea.com", "ibytedtos.com", "cdninstagram.com", "fbcdn.net", "api.apify.com"];

export function allowedVideoResource(value: string) {
  try {
    const u = new URL(value);
    return u.protocol === "https:" && !u.username && !u.password && !u.port &&
      DOMAINS.some(d => u.hostname === d || u.hostname.endsWith(`.${d}`));
  } catch { return false; }
}

/** Bounded platform-only reads; every redirect is checked before fetching. */
export async function fetchVideoResource(url: string, maxBytes = MAX_MEDIA_BYTES, fetcher: typeof fetch = fetch): Promise<Blob | null> {
  for (let hop = 0; hop < 4; hop++) {
    if (!allowedVideoResource(url)) return null;
    const res = await fetcher(url, { redirect: "manual", signal: AbortSignal.timeout(20000) });
    if ([301, 302, 303, 307, 308].includes(res.status)) {
      const location = res.headers.get("location");
      await res.body?.cancel();
      if (!location) return null;
      url = new URL(location, url).href;
      continue;
    }
    if (!res.ok || Number(res.headers.get("content-length")) > maxBytes) { await res.body?.cancel(); return null; }
    const reader = res.body?.getReader();
    if (!reader) return null;
    const chunks: Uint8Array<ArrayBuffer>[] = [];
    let bytes = 0;
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      bytes += chunk.value.byteLength;
      if (bytes > maxBytes) { await reader.cancel(); return null; }
      chunks.push(new Uint8Array(chunk.value));
    }
    return new Blob(chunks, { type: res.headers.get("content-type")?.split(";")[0] || "application/octet-stream" });
  }
  return null;
}

/** Read every SSE event, including frames split across network chunks. */
export async function readTranscriptStream(response: Response) {
  const reader = response.body?.getReader();
  if (!reader) throw new Error("Transcription returned no speech text.");
  const decoder = new TextDecoder();
  let pending = "", text = "", completed = false;
  function frame(value: string) {
    const data = value.split("\n").filter(l => l.startsWith("data:")).map(l => l.slice(5).trim()).join("\n");
    if (!data || data === "[DONE]") return;
    const event = JSON.parse(data);
    if (event.type === "error" || event.error) throw new Error("Audio transcription failed; no spoken transcript was saved.");
    if (event.type === "transcript.text.delta") text += event.delta || "";
    if (event.type === "transcript.text.done") { text = event.text ?? text; completed = true; }
  }
  while (true) {
    const chunk = await reader.read();
    if (chunk.done) break;
    pending += decoder.decode(chunk.value, { stream: true }).replace(/\r/g, "");
    let boundary = pending.indexOf("\n\n");
    while (boundary >= 0) {
      frame(pending.slice(0, boundary)); pending = pending.slice(boundary + 2);
      boundary = pending.indexOf("\n\n");
    }
  }
  pending += decoder.decode();
  if (pending.trim()) frame(pending);
  if (!completed || !text.trim()) throw new Error("Audio transcription did not finish; no partial transcript was saved.");
  return text.trim();
}

export async function transcribeVideoAudio(url: string) {
  const media = await fetchVideoResource(url);
  if (!media || !media.size) throw new Error("The video's audio could not be downloaded, or the file is too large.");
  if (!/^(audio|video)\//.test(media.type)) throw new Error("No playable audio was available from this video.");
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) throw new Error("Audio transcription is not configured.");
  const form = new FormData();
  form.append("model", "openai/gpt-transcribe");
  form.append("file", media, media.type.startsWith("video/") ? "video.mp4" : "audio.mp3");
  form.append("response_format", "json");
  form.append("stream", "true");
  const run = createLovableAiGatewayRunIdFetch();
  const response = await run.fetch("https://ai.gateway.lovable.dev/v1/audio/transcriptions", {
    method: "POST", headers: { Authorization: `Bearer ${apiKey}`, "X-Lovable-AIG-SDK": "fetch" }, body: form,
  });
  if (!response.ok) {
    // Terminal failures are not retried or replaced with another model.
    const body = await response.json().catch(() => null) as { message?: string; error?: { message?: string } } | null;
    throw new Error(body?.message || body?.error?.message || `Audio transcription unavailable (${response.status}); the video link can still be saved without a transcript.`);
  }
  return readTranscriptStream(response);
}