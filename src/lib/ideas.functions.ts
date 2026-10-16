import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const inspireIdeas = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ category: z.string().max(40) }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: vids } = await supabase
      .from("trend_videos")
      .select("title,platform,views,analysis")
      .eq("category", data.category)
      .order("views", { ascending: false })
      .limit(10);
    const { generateTextStreamed } = await import("@/lib/ai/gateway.server");
    const text = await generateTextStreamed(
      `You suggest video ideas for a camera-shy beginner making 2-4 minute talking-to-camera videos. Base each idea on what's working in the trending videos given, but make it personal and easy to talk about from one's own experience. Return ONLY a JSON array of 5 objects: {"title": string (a punchy video title), "notes": string (1-2 sentences: the angle + which trend pattern it borrows)}.`,
      (vids ?? []).map((v) => `- "${v.title}" (${v.platform}, ${v.views} views) why: ${(v.analysis as { why?: string })?.why ?? ""}`).join("\n") || "No trend data; use general knowledge.",
    );
    let ideas: { title: string; notes: string }[] = [];
    try {
      ideas = JSON.parse(text.slice(text.indexOf("["), text.lastIndexOf("]") + 1));
    } catch {
      throw new Error("Couldn't come up with ideas this time. Please try again.");
    }
    const rows = ideas.slice(0, 5).map((i) => ({ user_id: userId, title: String(i.title).slice(0, 200), notes: String(i.notes ?? "").slice(0, 1000), category: data.category }));
    const { error } = await supabase.from("ideas").insert(rows);
    if (error) throw new Error(error.message);
    return { added: rows.length };
  });
