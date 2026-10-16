import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

export const Route = createFileRoute("/api/public/jobs/refresh-trends")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        const { refreshCategory, SEARCH_TERMS } = await import("@/lib/trends.server");
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: done } = await supabaseAdmin.from("trend_refreshes").select("category, refreshed_at");
        const last = new Map((done ?? []).map((r) => [r.category, r.refreshed_at]));
        // Refresh the two stalest topics each run to spread out cost.
        const next = Object.keys(SEARCH_TERMS)
          .sort((a, b) => String(last.get(a) ?? "").localeCompare(String(last.get(b) ?? "")))
          .slice(0, 2);
        const results: Record<string, unknown> = {};
        for (const c of next) {
          try {
            results[c] = await refreshCategory(c);
          } catch (e) {
            results[c] = { error: e instanceof Error ? e.message : String(e) };
          }
        }
        return Response.json({ success: true, results });
      },
    },
  },
});
