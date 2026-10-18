import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { Bookmark, ExternalLink, Loader2, ScrollText, Wand2 } from "lucide-react";
import { VideoScriptDialog } from "@/components/VideoScriptDialog";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { CATEGORIES, HOOKS, STYLES, TONES, categoryLabel } from "@/lib/constants";
import { collectionsQuery, ideasQuery, profileQuery, scriptsQuery, trendsQuery } from "@/lib/queries";
import { deliveryInsights, selectInsightVideos } from "@/lib/delivery-insights";
import { generateScript } from "@/lib/scripts.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/studio/")({
  validateSearch: z.object({ idea: z.string().optional(), reference: z.string().uuid().optional() }),
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Script studio — Speakeasy" },
      { name: "description", content: "Turn an idea into a talking-video script." },
      { property: "og:title", content: "Script studio — Speakeasy" },
      { property: "og:description", content: "Turn an idea into a talking-video script." },
    ],
  }),
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(ideasQuery),
      context.queryClient.ensureQueryData(scriptsQuery),
      context.queryClient.ensureQueryData(profileQuery),
      context.queryClient.ensureQueryData(collectionsQuery),
      context.queryClient.ensureQueryData(trendsQuery),
    ]);
  },
  component: Studio,
});

function Chips<T extends string>({ label, options, value, onChange }: { label: string; options: readonly T[]; value: T; onChange: (v: T) => void }) {
  return (
    <div>
      <p className="mb-2 text-sm font-semibold">{label}</p>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button type="button" key={o} onClick={() => onChange(o)}
            className={cn("rounded-full border px-3 py-1 text-sm", value === o ? "border-ink bg-ink text-ink-foreground" : "bg-background hover:border-ink")}>
            {o}
          </button>
        ))}
      </div>
    </div>
  );
}

function Studio() {
  const { idea: ideaId, reference } = Route.useSearch();
  const { data: ideas } = useSuspenseQuery(ideasQuery);
  const { data: scripts } = useSuspenseQuery(scriptsQuery);
  const { data: profile } = useSuspenseQuery(profileQuery);
  const { data: collections } = useSuspenseQuery(collectionsQuery);
  const { data: videos } = useSuspenseQuery(trendsQuery);
  const [selectedIds, setSelectedIds] = useState<string[]>(reference ? [reference] : []);
  const [videoSearch, setVideoSearch] = useState("");
  const [videoScope, setVideoScope] = useState("all");
  const [videoCategory, setVideoCategory] = useState("all");
  const [scriptVideo, setScriptVideo] = useState<(typeof videos)[number] | null>(null);
  const idea = ideas.find((i) => i.id === ideaId);
  const [topic, setTopic] = useState(idea?.title ?? "");
  const [notes, setNotes] = useState(idea?.notes ?? "");
  const [category, setCategory] = useState(idea?.category ?? profile?.topics?.[0] ?? "career");
  const [length, setLength] = useState("3 min");
  const [style, setStyle] = useState<string>("storytime");
  const [tone, setTone] = useState<string>(TONES[0]);
  const [hook, setHook] = useState<string>(HOOKS[0]);
  const [busy, setBusy] = useState(false);
  const gen = useServerFn(generateScript);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const references = selectInsightVideos(videos, category, style, selectedIds);
  const delivery = deliveryInsights(references);
  const selectableVideos = videos.filter((v) =>
    (videoScope === "all" || collections.some((item) => item.video_id === v.id)) &&
    (videoCategory === "all" || v.category === videoCategory) &&
    `${v.title} ${v.creator ?? ""} ${v.style ?? ""}`.toLowerCase().includes(videoSearch.trim().toLowerCase())
  );

  function toggleReference(id: string) {
    setSelectedIds((current) => current.includes(id) ? current.filter((item) => item !== id) : current.length < 4 ? [...current, id] : current);
  }

  async function go() {
    if (topic.trim().length < 2) { toast.error("Add a topic first"); return; }
    setBusy(true);
    try {
      const { id } = await gen({ data: { topic, notes, category, lengthMinutes: parseInt(length), style, tone, hook, ideaId: idea?.id ?? null, referenceVideoIds: selectedIds } });
      await qc.invalidateQueries({ queryKey: ["scripts"] });
      navigate({ to: "/studio/$scriptId", params: { scriptId: id } });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't write the script");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell>
      <p className="text-sm font-semibold uppercase tracking-wider text-primary">Script studio</p>
      <h1 className="text-4xl font-extrabold">From idea to words you can say</h1>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-5 rounded-3xl border-2 border-ink bg-card p-6 shadow-pop">
          <div>
            <p className="mb-2 text-sm font-semibold">What's the video about?</p>
            <Input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. 3 things I wish I knew before my first salary negotiation" />
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} className="mt-2" rows={3} placeholder="Your own story or points (makes it sound like you)" />
          </div>
          <Chips label="Topic" options={CATEGORIES.map((c) => c.id)} value={category} onChange={setCategory} />
          <Chips label="Length" options={["2 min", "3 min", "4 min"] as const} value={length as "3 min"} onChange={setLength} />
          {selectedIds.length ? <p className="text-sm"><span className="font-semibold">Reference style:</span> {references[0]?.style ?? "Selected video"} · primary reference: {references[0]?.title}</p> : <Chips label="Style" options={STYLES} value={style as (typeof STYLES)[number]} onChange={setStyle} />}
          <Chips label="Tone" options={TONES} value={tone as (typeof TONES)[number]} onChange={setTone} />
          <Chips label="Hook" options={HOOKS} value={hook as (typeof HOOKS)[number]} onChange={setHook} />
          <section aria-label="Video references" className="space-y-3 border-t pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-semibold"><Bookmark className="size-4" /> Reference videos</h2>
              <span className="text-xs text-muted-foreground">{selectedIds.length}/4 selected</span>
            </div>
            <label className="flex items-center gap-3 text-sm">
              <Checkbox checked={!selectedIds.length} onCheckedChange={(checked) => { if (checked) setSelectedIds([]); }} />
              Use top videos in {categoryLabel(category).toLowerCase()}
            </label>
            <div className="flex flex-wrap gap-2" aria-label="Reference library">
              <Button size="sm" variant={videoScope === "all" ? "ink" : "outline"} aria-pressed={videoScope === "all"} onClick={() => setVideoScope("all")}>All videos ({videos.length})</Button>
              <Button size="sm" variant={videoScope === "collected" ? "ink" : "outline"} aria-pressed={videoScope === "collected"} onClick={() => setVideoScope("collected")}><Bookmark /> Collected</Button>
            </div>
            <Input aria-label="Search reference videos" placeholder="Search videos, creators or styles" value={videoSearch} onChange={(e) => setVideoSearch(e.target.value)} />
            <select aria-label="Reference topic" value={videoCategory} onChange={(e) => setVideoCategory(e.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
              <option value="all">All topics</option>
              {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
            <div className="max-h-96 overflow-y-auto" aria-label="Available reference videos">
            {selectableVideos.map((v) => (
              <div key={v.id} className="flex items-start gap-3 border-b py-3 last:border-b-0">
                <Checkbox id={`reference-${v.id}`} checked={selectedIds.includes(v.id)} disabled={!selectedIds.includes(v.id) && selectedIds.length >= 4} onCheckedChange={() => toggleReference(v.id)} />
                <label htmlFor={`reference-${v.id}`} className="min-w-0 flex-1 cursor-pointer text-sm">
                  <span className="block font-medium break-words">{v.title}</span>
                  <span className="text-xs text-muted-foreground">{v.style} · {categoryLabel(v.category)}{selectedIds[0] === v.id ? " · Primary style" : ""}</span>
                  <span className="block text-xs text-muted-foreground">{v.transcript?.trim() ? "Transcript available" : "Transcript unavailable"}</span>
                </label>
                <Button variant="ghost" size="icon" title="View full script" aria-label={`View full script: ${v.title}`} onClick={() => setScriptVideo(v)}><ScrollText className="size-4" /></Button>
                {v.url && <a href={v.url} target="_blank" rel="noreferrer" aria-label={`Watch original: ${v.title}`} className="text-primary"><ExternalLink className="size-4" /></a>}
              </div>
            ))}
            {!selectableVideos.length && <p className="py-3 text-sm text-muted-foreground">No videos match these filters.</p>}
            </div>
            {selectedIds.length > 0 && <div className="flex flex-wrap gap-2" aria-label="Selected references">{references.map((v) => <Button key={v.id} variant="outline" size="sm" className="h-auto max-w-full whitespace-normal text-left" onClick={() => toggleReference(v.id)} aria-label={`Remove reference: ${v.title}`}>{v.title} ×</Button>)}</div>}
            <p className="text-sm font-semibold">Target pace: {delivery.wpm} wpm <span className="font-normal text-muted-foreground">{delivery.measuredCount ? `· measured from ${delivery.measuredCount} reference${delivery.measuredCount === 1 ? "" : "s"}` : "· default, no reliable transcript pace"}</span></p>
          </section>
          <Button variant="pop" size="lg" className="h-auto min-h-12 max-w-full whitespace-normal px-4 py-3" onClick={go} disabled={busy}>
            {busy ? <><Loader2 className="animate-spin" /> Studying top videos & writing…</> : <><Wand2 /> Write my script</>}
          </Button>
        </div>

        <div className="space-y-4">
          {ideas.length > 0 && (
            <div className="rounded-3xl border bg-card p-5 shadow-card">
              <p className="font-semibold">Start from an idea</p>
              <div className="mt-3 space-y-2">
                {ideas.slice(0, 6).map((i) => (
                  <button key={i.id} onClick={() => { setTopic(i.title); setNotes(i.notes ?? ""); if (i.category) setCategory(i.category); }}
                    className="block w-full rounded-xl bg-secondary px-3 py-2 text-left text-sm hover:bg-highlight">
                    {i.title}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="rounded-3xl border bg-card p-5 shadow-card">
            <p className="font-semibold">Your scripts</p>
            <div className="mt-3 space-y-2">
              {scripts.map((s) => (
                <Link key={s.id} to="/studio/$scriptId" params={{ scriptId: s.id }} className="block rounded-xl border px-3 py-2 text-sm hover:border-ink">
                  <span className="font-medium">{s.title}</span>
                  <span className="block text-xs text-muted-foreground">{s.length_minutes} min · {s.style}</span>
                </Link>
              ))}
              {!scripts.length && <p className="text-sm text-muted-foreground">None yet.</p>}
            </div>
          </div>
          <p className="text-xs text-muted-foreground">Scripts borrow hooks, structure and pacing from top {categoryLabel(category).toLowerCase()} videos on the trends board.</p>
        </div>
      </div>
      <VideoScriptDialog video={scriptVideo} onClose={() => setScriptVideo(null)} />
    </AppShell>
  );
}
