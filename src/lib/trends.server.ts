import { generateTextStreamed } from "@/lib/ai/gateway.server";
import { readTikTokWithFallback } from "@/lib/tiktok-direct.server";
import { captionText } from "@/lib/tiktok-direct.server";
import { fetchVideoResource, transcribeVideoAudio } from "@/lib/video-transcription.server";

const GATEWAY = "https://connector-gateway.lovable.dev/apify/acts";

export const SEARCH_TERMS: Record<string, { query: string; hashtag: string }> = {
  career: { query: "career advice", hashtag: "careeradvice" },
  tech: { query: "AI tools explained", hashtag: "techtips" },
  lifestyle: { query: "lifestyle advice talking", hashtag: "lifeadvice" },
  study: { query: "study tips", hashtag: "studytips" },
  finance: { query: "personal finance tips", hashtag: "personalfinance" },
  beauty: { query: "skincare advice", hashtag: "skincaretips" },
};

type Raw = {
  platform: string;
  title: string;
  creator: string | null;
  url: string;
  views: number;
  likes: number;
  duration_seconds: number;
  caption: string;
  transcript: string;
  mediaUrl?: string | undefined;
  transcriptSource?: "subtitles" | "audio";
  transcriptWarning?: string;
};

function headers() {
  const lovable = process.env["LOVABLE_API_KEY"];
  const apify = process.env["APIFY_API_KEY"];
  if (!lovable || !apify) throw new Error("Scraping service is not configured");
  return {
    Authorization: `Bearer ${lovable}`,
    "X-Connection-Api-Key": apify,
    "Content-Type": "application/json",
  };
}

async function runActor(actor: string, input: unknown, strict = false): Promise<any[]> {
  const res = await fetch(`${GATEWAY}/${actor}/run-sync-get-dataset-items?timeout=240`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const body = await res.text();
    console.error(`Apify ${actor} failed [${res.status}]: ${body.slice(0, 500)}`);
    if (strict) throw new Error(`Video details could not be fetched (Apify ${res.status}): ${body.slice(0, 500)}`);
    return [];
  }
  const data = await res.json();
  return Array.isArray(data) ? data : [];
}

function vttToText(vtt: string) {
  return vtt
    .split("\n")
    .filter((l) => l.trim() && !l.includes("-->") && !/^WEBVTT/.test(l) && !/^\d+$/.test(l.trim()))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

function hmsToSeconds(s: string) {
  return s.split(":").reduce((acc, p) => acc * 60 + Number(p || 0), 0);
}

async function scrapeTikTok(query: string): Promise<Raw[]> {
  const items = await runActor("clockworks~tiktok-scraper", {
    searchQueries: [query],
    resultsPerPage: 12,
    searchSection: "/video",
    shouldDownloadSubtitles: true,
  });
  const out = await Promise.all(items.map((x) => mapTikTok(x, 45)));
  return out.filter((x): x is Raw => !!x);
}

async function mapTikTok(x: any, minDur = 0): Promise<Raw | null> {
      const dur = x.videoMeta?.duration ?? 0;
      if (!x.webVideoUrl || dur < minDur) return null;
      let transcript = "";
      const link = (x.videoMeta?.subtitleLinks ?? []).find((s: any) => String(s.language).startsWith("eng")) ?? x.videoMeta?.subtitleLinks?.[0];
      if (link?.downloadLink) {
        try {
           const captions = await fetchVideoResource(link.downloadLink, 2_000_000);
           if (captions) transcript = captionText(await captions.text());
        } catch {
          /* subtitle optional */
        }
      }
      return {
        platform: "tiktok",
        title: String(x.text ?? "").split("\n")[0]?.slice(0, 160) || "TikTok video",
        creator: x.authorMeta?.name ? `@${x.authorMeta.name}` : null,
        url: x.webVideoUrl,
        views: Number(x.playCount ?? 0),
        likes: Number(x.diggCount ?? 0),
        duration_seconds: Math.round(dur),
        caption: String(x.text ?? ""),
        transcript,
        mediaUrl: x.videoMeta?.downloadAddr || x.mediaUrls?.[0],
      };
}

async function scrapeYouTube(query: string): Promise<Raw[]> {
  const items = await runActor("streamers~youtube-scraper", {
    searchQueries: [query],
    maxResults: 8,
    maxResultsShorts: 0,
    maxResultStreams: 0,
    downloadSubtitles: true,
    subtitlesLanguage: "en",
    subtitlesFormat: "plaintext",
    videoType: "video",
    lengthFilter: "under4",
  });
  return items.filter((x) => x.url).map(mapYouTube);
}

function mapYouTube(x: any): Raw {
  return {
      platform: "youtube",
      title: String(x.title ?? "YouTube video").slice(0, 160),
      creator: x.channelName ?? null,
      url: x.url,
      views: Number(x.viewCount ?? 0),
      likes: Number(x.likes ?? 0),
      duration_seconds: hmsToSeconds(String(x.duration ?? "0")),
      caption: String(x.text ?? ""),
      transcript: String(x.subtitles?.[0]?.plaintext ?? "").replace(/\s+/g, " "),
  };
}

// Reels have no transcript, so drop captions that are clearly not English.
const NON_ENGLISH_HINTS = /\b(el|la|los|las|una|para|gratis|sin|más|está|assim|celular|muito|mais|você|uma|com|das|und|der|die|nicht|pour|les|des|avec)\b/i;

async function scrapeInstagram(hashtag: string): Promise<Raw[]> {
  const items = await runActor("apify~instagram-hashtag-scraper", {
    hashtags: [hashtag],
    resultsType: "reels",
    resultsLimit: 10,
  });
  return items
    .filter((x) => x.url && Number(x.videoDuration ?? 0) >= 30)
    .filter((x) => !NON_ENGLISH_HINTS.test(String(x.caption ?? "")))
    .map(mapInstagram);
}

function mapInstagram(x: any): Raw {
  return {
      platform: "instagram",
      title: String(x.caption ?? "").split("\n")[0]?.slice(0, 160) || "Instagram reel",
      creator: x.ownerUsername ? `@${x.ownerUsername}` : null,
      url: x.url,
      views: Number(x.videoPlayCount ?? x.videoViewCount ?? 0),
      likes: Number(x.likesCount ?? 0),
      duration_seconds: Math.round(Number(x.videoDuration ?? 0)),
      caption: String(x.caption ?? ""),
      transcript: "",
      mediaUrl: typeof x.videoUrl === "string" ? x.videoUrl : undefined,
  };
}

/** Fetch one video's details (stats, caption, subtitles) from its link. TikTok is read directly first, Apify as fallback. */
export async function scrapeOne(platform: string, url: string): Promise<Raw | null> {
  if (platform === "tiktok") {
    return readTikTokWithFallback(url, async () => {
      const [x] = await runActor("clockworks~tiktok-scraper", { postURLs: [url], shouldDownloadSubtitles: true, shouldDownloadVideos: true, resultsPerPage: 1 }, true);
      return x ? await mapTikTok(x) : null;
    });
  }
  try {
    if (platform === "youtube") {
      const [x] = await runActor("streamers~youtube-scraper", { startUrls: [{ url }], maxResults: 1, downloadSubtitles: true, subtitlesLanguage: "en", subtitlesFormat: "plaintext" });
      return x?.url ? mapYouTube(x) : null;
    }
    if (platform === "instagram") {
      const [x] = await runActor("apify~instagram-scraper", { directUrls: [url], resultsType: "posts", resultsLimit: 1 });
      return x?.url ? mapInstagram(x) : null;
    }
  } catch (e) {
    console.error("scrapeOne failed", e);
  }
  return null;
}

/** Import-only audio fallback: discovery refreshes do not trigger audio billing. */
export async function retrieveSpokenTranscript(video: Raw): Promise<Raw> {
  if (video.transcript.trim()) return { ...video, transcriptSource: "subtitles" };
  if (!video.mediaUrl) return { ...video, transcriptWarning: "The spoken transcript could not be retrieved: no subtitles or accessible video audio were available." };
  try {
    return { ...video, transcript: await transcribeVideoAudio(video.mediaUrl), transcriptSource: "audio" };
  } catch (error) {
    return { ...video, transcriptWarning: error instanceof Error ? error.message : "The spoken transcript could not be retrieved." };
  }
}

type Analysis = {
  index: number;
  style: string;
  hook: string;
  structure: string[];
  wpm: number | null;
  breaks: string;
  phrasing: string;
  effects: string[];
  why: string;
  talking: boolean;
};

export async function analyzeVideos(videos: Raw[], category: string, focus?: string): Promise<(Analysis | undefined)[]> {
  if (!videos.length) return [];
  const instructions = `You analyse short-form talking-to-camera videos for creators learning to speak confidently.
For each video, using its transcript (if any), caption, duration and stats, return ONLY a JSON array (no markdown) of objects:
{"index": number, "talking": boolean (true only if it is likely one person talking to camera AND in English — set false for Spanish, Portuguese or any non-English caption/transcript), "style": one of "storytime"|"list"|"hot take"|"tutorial", "hook": string (what the first ~3 seconds do), "structure": string[] (3-6 beats), "wpm": number|null (words in transcript / minutes; null if no transcript), "breaks": string (pauses & rhythm), "phrasing": string (how it's written), "effects": string[] (likely on-screen emojis, text, cuts, sound — infer from caption/format), "why": string (why it performed)}.
Be concrete and quote short phrases from the transcript when available. A creator caption is NOT spoken words.
When the transcript is absent, set wpm to null, and state that hooks, structure, pauses and phrasing cannot be verified from speech. Never invent quotes or treat the caption as a spoken script.`;
  const prompt = `Category: ${category}\n${focus ? `The creator especially wants to learn: ${focus}\nAddress this directly in "why".\n` : ""}\n` +
    videos
      .map((v, i) => `#${i} [${v.platform}] ${v.duration_seconds}s, ${v.views} views, ${v.likes} likes\nCreator caption (not speech): ${v.caption.slice(0, 400)}\nFull spoken transcript: ${v.transcript || "(unavailable — do not infer speech)"}`)
      .join("\n\n");
  const text = await generateTextStreamed(instructions, prompt);
  try {
    const arr = JSON.parse(text.slice(text.indexOf("["), text.lastIndexOf("]") + 1)) as Analysis[];
    return videos.map((_, i) => arr.find((a) => a.index === i));
  } catch {
    console.error("Analysis parse failed", text.slice(0, 300));
    return videos.map(() => undefined);
  }
}

export async function refreshCategory(category: string) {
  const terms = SEARCH_TERMS[category];
  if (!terms) throw new Error("Unknown category");
  const results = await Promise.all([scrapeTikTok(terms.query), scrapeYouTube(terms.query), scrapeInstagram(terms.hashtag)]);
  // Keep the top performers per platform to control AI cost.
  const picked = results.flatMap((list) => list.sort((a, b) => b.views - a.views).slice(0, 5));
  const analyses = await analyzeVideos(picked, category);

  const rows = picked
    .map((v, i) => ({ v, a: analyses[i] }))
    .filter(({ a }) => !a || a.talking !== false)
    .map(({ v, a }) => ({
      platform: v.platform,
      category,
      title: v.title,
      creator: v.creator,
      url: v.url,
      views: v.views,
      likes: v.likes,
      duration_seconds: v.duration_seconds,
      style: a?.style ?? null,
      source: "live",
      caption: v.caption,
      transcript: v.transcript || null,
      analysis: a
        ? { hook: a.hook, structure: a.structure, wpm: a.wpm ?? undefined, breaks: a.breaks, phrasing: a.phrasing, effects: a.effects, why: a.why }
        : {},
      fetched_at: new Date().toISOString(),
    }));

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  if (rows.length) {
    const { data: saved, error } = await supabaseAdmin.from("trend_videos").upsert(rows, { onConflict: "url" }).select("id, views, likes");
    if (error) throw new Error(error.message);
    // Keep a per-scrape snapshot so we can track each video's growth over time.
    if (saved?.length) {
      await supabaseAdmin.from("trend_snapshots").insert(saved.map((s) => ({ video_id: s.id, views: s.views, likes: s.likes })));
    }
  }
  await supabaseAdmin.from("trend_refreshes").upsert({ category, refreshed_at: new Date().toISOString(), video_count: rows.length });
  return { added: rows.length };
}
