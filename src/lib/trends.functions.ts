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

/** Import a single video someone found (e.g. RedNote) with its spoken script. */
export const importVideo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        url: z.string().url().max(500),
        category: z.string().max(40),
        platform: z.enum(["rednote", "tiktok", "youtube", "instagram"]),
        title: z.string().min(2).max(200),
        transcript: z.string().min(20).max(8000),
        views: z.number().int().min(0).max(1e11),
        likes: z.number().int().min(0).max(1e11),
        durationSeconds: z.number().int().min(10).max(900),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { analyzeVideos } = await import("@/lib/trends.server");
    const [a] = await analyzeVideos(
      [{ platform: data.platform, title: data.title, creator: null, url: data.url, views: data.views, likes: data.likes, duration_seconds: data.durationSeconds, caption: data.title, transcript: data.transcript }],
      data.category,
    );
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("trend_videos").upsert(
      {
        platform: data.platform,
        category: data.category,
        title: data.title,
        url: data.url,
        views: data.views,
        likes: data.likes,
        duration_seconds: data.durationSeconds,
        style: a?.style ?? null,
        source: "imported",
        transcript: data.transcript,
        added_by: context.userId,
        analysis: a ? { hook: a.hook, structure: a.structure, wpm: a.wpm ?? undefined, breaks: a.breaks, phrasing: a.phrasing, effects: a.effects, why: a.why } : {},
      },
      { onConflict: "url" },
    );
    if (error) throw new Error(error.message);
    return { ok: true };
  });
