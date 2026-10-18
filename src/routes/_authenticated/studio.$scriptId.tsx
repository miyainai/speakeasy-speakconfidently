import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Copy, Video, Save, ArrowLeft, ExternalLink } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { PLATFORMS, type EditCue } from "@/lib/constants";
import { scriptQuery, trendsQuery } from "@/lib/queries";
import { deliveryInsights, spokenWordCount } from "@/lib/delivery-insights";

export const Route = createFileRoute("/_authenticated/studio/$scriptId")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Edit script — Speakeasy" },
      { name: "description", content: "Polish your script and get edit prompts." },
      { property: "og:title", content: "Edit script — Speakeasy" },
      { property: "og:description", content: "Polish your script and get edit prompts." },
    ],
  }),
  loader: async ({ context, params }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(scriptQuery(params.scriptId)),
      context.queryClient.ensureQueryData(trendsQuery),
    ]);
  },
  component: ScriptPage,
});

function ScriptPage() {
  const { scriptId } = Route.useParams();
  const { data: script } = useSuspenseQuery(scriptQuery(scriptId));
  const { data: trends } = useSuspenseQuery(trendsQuery);
  const [body, setBody] = useState(script.body);
  const qc = useQueryClient();
  const cues = (script.edit_cues as EditCue[]) ?? [];
  const sources = trends.filter((t) => script.source_video_ids.includes(t.id));
  const words = spokenWordCount(body);
  const delivery = deliveryInsights(sources);

  async function save() {
    const { error } = await supabase.from("scripts").update({ body, updated_at: new Date().toISOString() }).eq("id", script.id);
    if (error) { toast.error(error.message); return; }
    qc.invalidateQueries({ queryKey: ["script", script.id] });
    toast.success("Saved");
  }

  return (
    <AppShell>
      <Link to="/studio" search={{}} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Studio</Link>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
        <h1 className="max-w-2xl break-words text-3xl font-extrabold">{script.title}</h1>
        <div className="flex gap-2">
          <Button variant="outline" onClick={save}><Save /> Save</Button>
          <Button asChild variant="pop" onClick={save}>
            <Link to="/record/$scriptId" params={{ scriptId: script.id }}><Video /> Record</Link>
          </Button>
        </div>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">{words} words · about {Math.round((words / delivery.wpm) * 10) / 10} min · {delivery.wpm} wpm {delivery.measuredCount ? "from reference videos" : "default pace"}</p>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <Textarea aria-label="Script text" value={body} onChange={(e) => setBody(e.target.value)} className="min-h-[360px] rounded-3xl bg-card p-4 text-base leading-relaxed shadow-card md:min-h-[560px] md:p-6" />
        <div className="space-y-4">
          <div className="rounded-3xl border bg-card p-5 shadow-card">
            <p className="font-semibold">🎬 Edit prompts</p>
            <p className="text-xs text-muted-foreground">Paste into CapCut, ChatGPT or your AI video tool.</p>
            <div className="mt-3 space-y-3">
              {cues.map((c, i) => (
                <div key={i} className="rounded-2xl bg-secondary p-3 text-sm">
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-ink px-2 py-0.5 font-mono text-xs text-ink-foreground">{c.time}</span>
                    <span className="font-medium">{c.cue}</span>
                    <button className="ml-auto" aria-label="Copy prompt" onClick={() => { navigator.clipboard.writeText(`At ${c.time}: ${c.prompt}`); toast.success("Copied"); }}>
                      <Copy className="h-4 w-4 text-muted-foreground hover:text-foreground" />
                    </button>
                  </div>
                  <p className="mt-1 text-muted-foreground">{c.prompt}</p>
                </div>
              ))}
            </div>
            {cues.length > 0 && (
              <Button variant="outline" size="sm" className="mt-3" onClick={() => { navigator.clipboard.writeText(cues.map((c) => `At ${c.time}: ${c.prompt}`).join("\n")); toast.success("All prompts copied"); }}>
                <Copy /> Copy all
              </Button>
            )}
          </div>
          {sources.length > 0 && (
            <div className="rounded-3xl border bg-card p-5 shadow-card">
              <p className="font-semibold">Learned from</p>
              <ul className="mt-2 space-y-2 text-sm">
                {sources.map((s) => (
                  <li key={s.id}>
                    <span className="text-xs text-muted-foreground">{PLATFORMS[s.platform]?.label} · </span>
                    {s.url ? (
                      <a href={s.url} target="_blank" rel="noopener noreferrer" className="underline decoration-muted-foreground/40 underline-offset-2 hover:text-primary">
                        {s.title} <ExternalLink className="inline h-3 w-3" />
                      </a>
                    ) : (
                      <>{s.title} <span className="text-xs text-muted-foreground">(no link available)</span></>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
