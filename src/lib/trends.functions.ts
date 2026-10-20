import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const refreshTrends = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ category: z.string().max(40) }).parse(d))
  .handler(async ({ data }) => {
    const { refreshCategory } = await import("@/lib/trends.server");
    return refreshCategory(data.category);
  });

/** Import a single video someone found; we read the link ourselves, and pasted text works as a fallback. */
export const importVideo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        url: z.string().url().max(500),
        category: z.string().max(40),
        platform: z.enum(["tiktok", "youtube", "instagram"]),
        title: z.string().max(200).optional().default(""),
        transcript: z.string().max(8000).optional().default(""),
        views: z.number().int().min(0).max(1e11).optional(),
        likes: z.number().int().min(0).max(1e11).optional(),
        durationSeconds: z.number().int().min(0).max(900).optional(),
        note: z.string().max(1000).optional().default(""),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { analyzeVideos, scrapeOne, retrieveSpokenTranscript } = await import("@/lib/trends.server");
    const details = await scrapeOne(data.platform, data.url);
    const scraped = details && !data.transcript.trim() ? await retrieveSpokenTranscript(details) : details;
    const v = {
      platform: data.platform,
      title: data.title || scraped?.title || "",
      creator: scraped?.creator ?? null,
      url: data.url,
      views: data.views ?? scraped?.views ?? 0,
      likes: data.likes ?? scraped?.likes ?? 0,
      duration_seconds: data.durationSeconds || scraped?.duration_seconds || 120,
      caption: scraped?.caption || data.title,
      transcript: data.transcript || scraped?.transcript || "",
    };
    if (!v.title && !v.caption && !v.transcript) {
      throw new Error("We couldn't read this video automatically. Please add a title or paste what they say.");
    }
    if (!v.title) v.title = (v.caption || v.transcript).split("\n")[0]?.slice(0, 160) || "Saved video";
    const [a] = await analyzeVideos([v], data.category, data.note || undefined);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("trend_videos").upsert(
      {
        platform: v.platform,
        category: data.category,
        title: v.title,
        creator: v.creator,
        url: v.url,
        views: v.views,
        likes: v.likes,
        duration_seconds: v.duration_seconds,
        style: a?.style ?? null,
        source: "imported",
        caption: v.caption || null,
        transcript: v.transcript || null,
        added_by: context.userId,
        analysis: {
          ...(a ? { hook: a.hook, structure: a.structure, wpm: v.transcript ? a.wpm ?? undefined : undefined, breaks: a.breaks, phrasing: a.phrasing, effects: a.effects, why: a.why } : {}),
          ...(data.note ? { note: data.note } : {}),
          transcript_source: data.transcript.trim() ? "user" : scraped?.transcriptSource ?? "unavailable",
          ...(!v.transcript ? { transcript_warning: scraped?.transcriptWarning || "No spoken transcript was retrieved. The caption is not the spoken script." } : {}),
        },
      },
      { onConflict: "url" },
    );
    if (error) throw new Error(error.message);
    return { ok: true, autoFilled: !!scraped, hasTranscript: !!v.transcript.trim(), transcriptWarning: !v.transcript.trim() ? scraped?.transcriptWarning || "The spoken transcript couldn't be retrieved. Only the link and available details were saved." : null };
  });
