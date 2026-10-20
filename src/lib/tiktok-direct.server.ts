/** Fetch-only TikTok extraction; no browser, proxies or external scraper. */
export type TikTokDetails = {
  platform: string; title: string; creator: string | null; url: string;
  views: number; likes: number; duration_seconds: number; caption: string; transcript: string;
  mediaUrl?: string | undefined;
};

type Obj = Record<string, unknown>;
const object = (v: unknown): Obj => v && typeof v === "object" ? v as Obj : {};
const text = (v: unknown) => typeof v === "string" ? v : "";
const number = (v: unknown) => Number.isFinite(Number(v)) ? Math.max(0, Number(v)) : 0;

export function isTikTokUrl(value: string) {
  try {
    const u = new URL(value);
    return u.protocol === "https:" && !u.username && !u.password && !u.port &&
      (u.hostname === "tiktok.com" || u.hostname.endsWith(".tiktok.com"));
  } catch { return false; }
}

function allowedCaptionUrl(value: string) {
  try {
    const u = new URL(value);
    return u.protocol === "https:" && !u.username && !u.password && !u.port &&
      ["tiktok.com", "tiktokcdn.com", "tiktokcdn-us.com", "byteoversea.com", "ibytedtos.com"].some(d => u.hostname === d || u.hostname.endsWith(`.${d}`));
  } catch { return false; }
}

/** Strip caption timing, cue IDs and markup rather than analysing them as speech. */
export function captionText(value: string) {
  return value.replace(/\r/g, "").split("\n")
    .filter(line => line.trim() && !line.includes("-->") && !/^(WEBVTT|NOTE|STYLE|REGION)(\s|$)/.test(line) && !/^\d+$/.test(line.trim()))
    .map(line => line.replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">"))
    .join(" ").replace(/\s+/g, " ").trim();
}

export function parseTikTokPage(html: string, url: string): { video: TikTokDetails; subtitleUrl: string } | null {
  for (const id of ["__UNIVERSAL_DATA_FOR_REHYDRATION__", "SIGI_STATE"]) {
    const json = html.match(new RegExp(`<script[^>]*id=["']${id}["'][^>]*>([\\s\\S]*?)<\\/script>`, "i"))?.[1];
    if (!json) continue;
    try {
      const root = object(JSON.parse(json));
      const detail = object(object(root["__DEFAULT_SCOPE__"])["webapp.video-detail"]);
      const item = id === "SIGI_STATE"
        ? object(Object.values(object(root["ItemModule"]))[0])
        : object(object(detail["itemInfo"])["itemStruct"]);
      if (!item["id"]) continue;
      const video = object(item["video"]), stats = object(item["stats"]), author = object(item["author"]);
      const caption = text(item["desc"]);
      const subtitles = Array.isArray(video["subtitleInfos"]) ? video["subtitleInfos"].map(object) : [];
      const subtitle = subtitles.find(s => text(s["LanguageCodeName"]).startsWith("eng")) ?? subtitles[0];
      return {
        video: { platform: "tiktok", title: caption.split("\n")[0]?.slice(0, 160) || "TikTok video", creator: text(author["uniqueId"]) ? `@${text(author["uniqueId"])}` : null,
          url, views: number(stats["playCount"]), likes: number(stats["diggCount"]), duration_seconds: Math.round(number(video["duration"])), caption, transcript: "", mediaUrl: text(video["downloadAddr"]) || text(video["playAddr"]) },
        subtitleUrl: text(subtitle?.["Url"]),
      };
    } catch { /* Unreadable page state: try the other public format. */ }
  }
  return null;
}

async function readPublic(url: string, allowed: (url: string) => boolean, fetcher: typeof fetch): Promise<{ body: string; url: string } | null> {
  for (let hop = 0; hop < 4; hop++) {
    if (!allowed(url)) return null;
    const res = await fetcher(url, { redirect: "manual", signal: AbortSignal.timeout(8000), headers: { Accept: "text/html,text/vtt,text/plain", "User-Agent": "Mozilla/5.0" } });
    if ([301, 302, 303, 307, 308].includes(res.status)) {
      const location = res.headers.get("location");
      await res.body?.cancel();
      if (!location) return null;
      url = new URL(location, url).href;
      continue;
    }
    if (!res.ok || Number(res.headers.get("content-length")) > 2_000_000) { await res.body?.cancel(); return null; }
    const reader = res.body?.getReader();
    if (!reader) return null;
    const decoder = new TextDecoder();
    let body = "", bytes = 0;
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      bytes += chunk.value.byteLength;
      if (bytes > 2_000_000) { await reader.cancel(); return null; }
      body += decoder.decode(chunk.value, { stream: true });
    }
    return { body: body + decoder.decode(), url };
  }
  return null;
}

export async function readTikTokDirect(url: string, fetcher: typeof fetch = fetch): Promise<TikTokDetails | null> {
  if (!isTikTokUrl(url)) throw new Error("Please enter a public HTTPS TikTok video link.");
  try {
    const page = await readPublic(url, isTikTokUrl, fetcher);
    if (!page) return null;
    const parsed = parseTikTokPage(page.body, page.url);
    if (!parsed) return null;
    if (parsed.subtitleUrl) {
      const captions = await readPublic(parsed.subtitleUrl, allowedCaptionUrl, fetcher);
      if (captions) parsed.video.transcript = captionText(captions.body);
    }
    return parsed.video;
  } catch { return null; /* Blocked/unavailable public data: caller may use Apify once. */ }
}

export async function readTikTokWithFallback(url: string, fallback: () => Promise<TikTokDetails | null>, fetcher: typeof fetch = fetch) {
  const direct = await readTikTokDirect(url, fetcher);
  if (direct?.transcript && direct.duration_seconds > 0) return direct;
  let scraped: TikTokDetails | null;
  try { scraped = await fallback(); } catch { return direct; }
  if (!scraped) return direct;
  return { ...scraped, transcript: scraped.transcript || direct?.transcript || "", mediaUrl: scraped.mediaUrl || direct?.mediaUrl };
}