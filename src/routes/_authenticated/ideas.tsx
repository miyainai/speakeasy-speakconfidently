import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Star, Trash2, PenLine, Sparkles, Loader2 } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { inspireIdeas } from "@/lib/ideas.functions";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { CATEGORIES, categoryLabel } from "@/lib/constants";
import { ideasQuery, profileQuery, uid } from "@/lib/queries";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/ideas")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Idea bank — Speakeasy" },
      { name: "description", content: "Jot down video ideas and turn them into scripts." },
      { property: "og:title", content: "Idea bank — Speakeasy" },
      { property: "og:description", content: "Jot down video ideas and turn them into scripts." },
    ],
  }),
  loader: async ({ context }) => {
    await Promise.all([context.queryClient.ensureQueryData(ideasQuery), context.queryClient.ensureQueryData(profileQuery)]);
  },
  component: Ideas,
});

function Ideas() {
  const { data: ideas } = useSuspenseQuery(ideasQuery);
  const { data: profile } = useSuspenseQuery(profileQuery);
  const qc = useQueryClient();
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [category, setCategory] = useState(profile?.topics?.[0] ?? "career");
  const refresh = () => qc.invalidateQueries({ queryKey: ["ideas"] });
  const inspire = useServerFn(inspireIdeas);
  const [inspiring, setInspiring] = useState(false);
  async function doInspire() {
    setInspiring(true);
    try {
      const r = await inspire({ data: { category } });
      toast.success(`${r.added} new ideas from what's trending`);
      refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't get ideas");
    } finally {
      setInspiring(false);
    }
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    const { error } = await supabase.from("ideas").insert({ user_id: await uid(), title, notes, category });
    if (error) { toast.error(error.message); return; }
    setTitle(""); setNotes(""); refresh();
  }

  return (
    <AppShell>
      <p className="text-sm font-semibold uppercase tracking-wider text-primary">Idea bank</p>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-4xl font-extrabold">Things you could talk about</h1>
        <Button variant="pop" onClick={doInspire} disabled={inspiring}>
          {inspiring ? <><Loader2 className="animate-spin" /> Reading the trends…</> : <><Sparkles /> Inspire me</>}
        </Button>
      </div>

      <form onSubmit={add} className="mt-6 rounded-3xl border-2 border-ink bg-card p-5 shadow-pop">
        <Input placeholder="e.g. What nobody tells you about your first job" value={title} onChange={(e) => setTitle(e.target.value)} className="text-base" />
        <Textarea placeholder="Notes, a story, a point you want to make… (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} className="mt-3" rows={2} />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {CATEGORIES.map((c) => (
            <button type="button" key={c.id} onClick={() => setCategory(c.id)}
              className={cn("rounded-full border px-3 py-1 text-xs", category === c.id ? "border-ink bg-ink text-ink-foreground" : "bg-background")}>
              {c.emoji} {c.label}
            </button>
          ))}
          <Button type="submit" className="ml-auto">Save idea</Button>
        </div>
      </form>

      <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {ideas.map((i) => (
          <div key={i.id} className="flex flex-col rounded-3xl border bg-card p-5 shadow-card">
            <div className="flex items-start gap-2">
              <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs">{categoryLabel(i.category)}</span>
              <button className="ml-auto" aria-label="Star" onClick={async () => { await supabase.from("ideas").update({ starred: !i.starred }).eq("id", i.id); refresh(); }}>
                <Star className={cn("h-4 w-4", i.starred ? "fill-primary text-primary" : "text-muted-foreground")} />
              </button>
              <button aria-label="Delete" onClick={async () => { await supabase.from("ideas").delete().eq("id", i.id); refresh(); }}>
                <Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive" />
              </button>
            </div>
            <h3 className="mt-3 font-bold">{i.title}</h3>
            {i.notes && <p className="mt-1 text-sm text-muted-foreground">{i.notes}</p>}
            <Button asChild variant="outline" size="sm" className="mt-auto self-start pt-0 mt-4">
              <Link to="/studio" search={{ idea: i.id }}><PenLine /> Write script</Link>
            </Button>
          </div>
        ))}
        {!ideas.length && <p className="text-muted-foreground">No ideas yet — browse the trends for inspiration.</p>}
      </div>
    </AppShell>
  );
}
