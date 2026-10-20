import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Eye, Heart, Clock, Gauge, Sparkles, RefreshCw, ExternalLink, Plus, Loader2, ScrollText, Copy, Bookmark } from "lucide-react";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { refreshTrends } from "@/lib/trends.functions";
import { ImportVideoDialog } from "@/components/ImportVideoDialog";
import { CollectVideoButton } from "@/components/CollectVideoButton";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CATEGORIES, PLATFORMS, formatCount, formatDuration, type VideoAnalysis } from "@/lib/constants";
import { collectionsQuery, profileQuery, trendsQuery } from "@/lib/queries";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Trend dashboard — Speakeasy" },
      { name: "description", content: "What's working in talking videos in your topics right now." },
      { property: "og:title", content: "Trend dashboard — Speakeasy" },
      { property: "og:description", content: "What's working in talking videos in your topics right now." },
    ],
  }),
  loader: async ({ context }) => {
    const profile = await context.queryClient.ensureQueryData(profileQuery);
    if (!profile?.onboarded) throw redirect({ to: "/onboarding" });
    await Promise.all([context.queryClient.ensureQueryData(trendsQuery), context.queryClient.ensureQueryData(collectionsQuery)]);
  },
  component: Dashboard,
});

type Video = ReturnType<typeof useTrends>[number];
function useTrends() {
  return useSuspenseQuery(trendsQuery).data;
}

function Dashboard() {
  const { data: profile } = useSuspenseQuery(profileQuery);
  const videos = useTrends();
  const { data: collections } = useSuspenseQuery(collectionsQuery);
  const [onlyCollected, setOnlyCollected] = useState(false);
  const [cat, setCat] = useState<string>(profile?.topics?.[0] ?? "career");
  const [open, setOpen] = useState<Video | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [onlyMine, setOnlyMine] = useState(false);
  const qc = useQueryClient();
  const refresh = useServerFn(refreshTrends);
  const { data: refreshes } = useQuery({
    queryKey: ["refreshes"],
    queryFn: async () => (await supabase.from("trend_refreshes").select("*")).data ?? [],
  });
  const lastRefresh = refreshes?.find((r) => r.category === cat)?.refreshed_at;

  async function doRefresh() {
    setRefreshing(true);
    try {
      const r = await refresh({ data: { category: cat } });
      toast.success(`Pulled ${r.added} fresh videos`);
      await qc.invalidateQueries({ queryKey: ["trends"] });
      await qc.invalidateQueries({ queryKey: ["refreshes"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't refresh trends");
    } finally {
      setRefreshing(false);
    }
  }

  const [weekOnly, setWeekOnly] = useState(false);
  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;

  const list = useMemo(() => {
    let l = cat === "all" ? videos : videos.filter((v) => v.category === cat);
    if (onlyMine) l = l.filter((v) => v.source === "imported");
    if (onlyCollected) l = l.filter((v) => collections.some((item) => item.video_id === v.id));
    if (weekOnly) l = l.filter((v) => new Date(v.fetched_at).getTime() >= weekAgo);
    return l.slice(0, 100);
  }, [videos, cat, onlyMine, onlyCollected, collections, weekOnly, weekAgo]);
  const stats = useMemo(() => {
    if (!list.length) return null;
    const a = list.map((v) => v.analysis as VideoAnalysis);
    const w = a.map((x) => x.wpm).filter((x): x is number => !!x);
    const avgWpm = w.length ? Math.round(w.reduce((s, x) => s + x, 0) / w.length) : 0;
    const avgLen = Math.round(list.reduce((s, v) => s + v.duration_seconds, 0) / list.length);
    const styles: Record<string, number> = {};
    list.forEach((v) => v.style && (styles[v.style] = (styles[v.style] ?? 0) + 1));
    const platforms: Record<string, number> = {};
    list.forEach((v) => (platforms[v.platform] = (platforms[v.platform] ?? 0) + 1));
    const fresh = list.filter((v) => new Date(v.fetched_at).getTime() >= weekAgo).length;
    return { avgWpm, avgLen, styles, platforms, fresh };
  }, [list, weekAgo]);

  const mine = profile?.topics ?? [];
  const ordered = [...CATEGORIES].sort((x, y) => Number(mine.includes(y.id)) - Number(mine.includes(x.id)));

  return (
    <AppShell>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-primary">Trend dashboard</p>
          <h1 className="text-4xl font-extrabold">What's working right now</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setImporting(true)}><Plus /> Add a video</Button>
          {cat !== "all" && (
            <Button variant="outline" className="h-auto min-h-10 max-w-full whitespace-normal py-2" onClick={doRefresh} disabled={refreshing}>
              {refreshing ? <><Loader2 className="animate-spin" /> Scraping TikTok, YouTube & Reels…</> : <><RefreshCw /> Pull latest</>}
            </Button>
          )}
          <Button asChild variant="ink"><Link to="/ideas"><Sparkles /> Turn into ideas</Link></Button>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        <Button variant={onlyCollected ? "ink" : "outline"} aria-pressed={onlyCollected} onClick={() => {
          setOnlyCollected((value) => !value); setOnlyMine(false); setCat("all"); setWeekOnly(false);
        }}><Bookmark /> Collected videos</Button>
        <Button variant={onlyMine ? "ink" : "outline"} aria-pressed={onlyMine} onClick={() => {
          setOnlyMine((value) => !value);
          setOnlyCollected(false);
          setCat("all");
          setWeekOnly(false);
        }}>Added videos</Button>
        <button onClick={() => setCat("all")}
          className={cn("rounded-full border-2 px-4 py-1.5 text-sm font-medium",
            cat === "all" ? "border-ink bg-ink text-ink-foreground" : "border-border bg-card hover:border-ink")}>
          🌍 All topics
        </button>
        {ordered.map((c) => (
          <button key={c.id} onClick={() => setCat(c.id)}
            className={cn("rounded-full border-2 px-4 py-1.5 text-sm font-medium",
              cat === c.id ? "border-ink bg-ink text-ink-foreground" : "border-border bg-card hover:border-ink")}>
            {c.emoji} {c.label}{mine.includes(c.id) && cat !== c.id ? " •" : ""}
          </button>
        ))}
        <button onClick={() => setWeekOnly((w) => !w)}
          className={cn("rounded-full border-2 px-4 py-1.5 text-sm font-medium",
            weekOnly ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:border-ink")}>
          🔥 Last 7 days
        </button>
      </div>

      <p className="mt-3 text-xs text-muted-foreground">
        {cat !== "all" && lastRefresh
          ? `Live data last pulled ${new Date(lastRefresh).toLocaleString()} · refreshes automatically every week`
          : `Top ${list.length} talking videos${weekOnly ? " from the last 7 days" : ""} · collected once, reused for everyone · hit “Pull latest” for fresh videos.`}
      </p>

      {stats && (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat icon={Clock} label="Typical length" value={formatDuration(stats.avgLen)} />
          <Stat icon={Gauge} label="Average pace" value={stats.avgWpm ? `${stats.avgWpm} wpm` : "—"} />
          <Stat icon={RefreshCw} label="Fresh this week" value={`${stats.fresh} videos`} />
          <div className="rounded-3xl border bg-card p-5 shadow-card">
            <p className="text-sm text-muted-foreground">Winning styles</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {Object.entries(stats.styles).map(([s, n]) => (
                <span key={s} className="rounded-full bg-highlight px-3 py-1 text-sm font-semibold text-highlight-foreground">{s} ×{n}</span>
              ))}
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {Object.entries(stats.platforms).map(([p, n]) => (
                <span key={p} className={cn("rounded-full px-3 py-1 text-xs font-semibold", PLATFORMS[p]?.className)}>{PLATFORMS[p]?.label ?? p} ×{n}</span>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {list.map((v, i) => {
          const a = v.analysis as VideoAnalysis;
          const p = PLATFORMS[v.platform];
          return (
            <article key={v.id} className="rounded-3xl border bg-card p-5 text-left shadow-card transition hover:-translate-y-0.5 hover:border-ink">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-display text-lg font-extrabold text-primary">#{i + 1}</span>
                <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", p?.className)}>{p?.label ?? v.platform}</span>
                <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs">{v.style}</span>
                <span className="ml-auto text-xs text-muted-foreground">{v.source === "starter" ? "starter example" : v.source === "imported" ? "added by creator" : v.creator}</span>
              </div>
              <h3 className="mt-3 text-lg font-bold leading-snug"><Button variant="ghost" onClick={() => setOpen(v)} className="h-auto w-full justify-start whitespace-normal p-0 text-left text-lg font-bold leading-snug">{v.title}</Button></h3>
              <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">🎣 {a.hook}</p>
              {v.source === "imported" && <p className="mt-2 text-xs font-medium text-muted-foreground">{v.transcript?.trim() ? "Spoken transcript available" : "Spoken transcript unavailable"}</p>}
              <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm text-muted-foreground">
                <span className="flex items-center gap-1"><Eye className="h-4 w-4" />{formatCount(v.views)}</span>
                <span className="flex items-center gap-1"><Heart className="h-4 w-4" />{formatCount(v.likes)}</span>
                <span className="flex items-center gap-1"><Clock className="h-4 w-4" />{formatDuration(v.duration_seconds)}</span>
                {a.wpm ? <span className="flex items-center gap-1"><Gauge className="h-4 w-4" />{a.wpm} wpm</span> : null}
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={() => setOpen(v)}><Sparkles /> Analysis & script</Button>
                <CollectVideoButton videoId={v.id} />
              </div>
            </article>
          );
        })}
         {!list.length && <p className="text-muted-foreground">{onlyCollected ? "No collected videos in this topic yet." : onlyMine ? "No added videos in this topic yet." : "No videos in this topic yet."}</p>}
      </div>

      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-xl">
          {open && <Breakdown key={open.id} v={open} />}
        </DialogContent>
      </Dialog>
      <ImportVideoDialog open={importing} onOpenChange={setImporting} category={cat === "all" ? (profile?.topics?.[0] ?? "career") : cat} onAdded={(url) => {
        const saved = qc.getQueryData(trendsQuery.queryKey)?.find((video) => video.url === url);
        if (!saved) return;
        setCat(saved.category);
        setWeekOnly(false);
        setOnlyMine(false);
        setOnlyCollected(false);
        setOpen(saved);
      }} />
    </AppShell>
  );
}

function Stat({ icon: Icon, label, value }: { icon: typeof Clock; label: string; value: string }) {
  return (
    <div className="rounded-3xl border bg-card p-5 shadow-card">
      <p className="flex items-center gap-2 text-sm text-muted-foreground"><Icon className="h-4 w-4" />{label}</p>
      <p className="mt-1 font-display text-3xl font-bold">{value}</p>
    </div>
  );
}

function Breakdown({ v }: { v: Video }) {
  const a = v.analysis as VideoAnalysis;
  const [showScript, setShowScript] = useState(false);
  const transcript = v.transcript?.trim();

  async function copyScript() {
    if (!transcript) return;
    try {
      await navigator.clipboard.writeText(transcript);
      toast.success("Script copied");
    } catch {
      toast.error("Couldn't copy the script. You can select the text instead.");
    }
  }

  return (
    <>
      <DialogHeader><DialogTitle className="font-display text-2xl">{v.title}</DialogTitle></DialogHeader>
      <div className="flex flex-wrap gap-2">
        <CollectVideoButton videoId={v.id} />
        <Button asChild variant="outline"><Link to="/studio" search={{ reference: v.id }}><Sparkles /> Use this style</Link></Button>
        <Button variant={showScript ? "outline" : "ink"} aria-pressed={!showScript} onClick={() => setShowScript(false)}><Sparkles /> Analysis</Button>
        <Button variant={showScript ? "ink" : "outline"} aria-pressed={showScript} onClick={() => setShowScript(true)}><ScrollText /> View full script</Button>
      </div>
      {showScript ? (
        <section aria-label="Full video script" className="space-y-3 text-sm">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-semibold">Spoken transcript</h3>
            {transcript && <Button variant="ghost" size="sm" onClick={copyScript}><Copy /> Copy script</Button>}
          </div>
          {transcript ? (
            <div className="space-y-2">
              {a.transcript_source && <p className="text-xs text-muted-foreground">{a.transcript_source === "audio" ? "Transcribed from video audio · may contain recognition errors" : a.transcript_source === "user" ? "Provided by you" : "Retrieved from spoken subtitles"}</p>}
              <p className="select-text whitespace-pre-wrap break-words leading-relaxed">{transcript}</p>
            </div>
          ) : (
            <p className="text-muted-foreground">{a.transcript_warning || "A spoken transcript isn't available for this video. The creator's caption is not the spoken script."}</p>
          )}
        </section>
      ) : <div className="space-y-4 text-sm">
        <Row t="🎣 Hook (first 3 seconds)">{a.hook}</Row>
        <Row t="🧱 Structure">
          <ol className="list-decimal space-y-0.5 pl-5">{a.structure?.map((s) => <li key={s}>{s}</li>)}</ol>
        </Row>
        <Row t="⏱ Pace">{transcript && a.wpm ? `${a.wpm} words per minute` : "Unavailable without a spoken transcript"}</Row>
        <Row t="⏸ Breaks & pauses">{a.breaks}</Row>
        <Row t="🗣 How it's written">{a.phrasing}</Row>
        <Row t="🎬 On-screen effects">
          <div className="flex flex-wrap gap-2">{a.effects?.map((e) => <span key={e} className="rounded-full bg-secondary px-2.5 py-1">{e}</span>)}</div>
        </Row>
        <div className="rounded-2xl bg-highlight p-4 text-highlight-foreground"><p className="font-semibold">Why it worked</p><p className="mt-1">{a.why}</p></div>
        {a.note && (
          <div className="rounded-2xl border border-primary/40 bg-primary/5 p-4">
            <p className="font-semibold">📝 Your note</p>
            <p className="mt-1 text-muted-foreground">{a.note}</p>
          </div>
        )}
      </div>}
      {v.url && <a href={v.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">Watch original <ExternalLink className="h-4 w-4" /></a>}
    </>
  );
}

function Row({ t, children }: { t: string; children: React.ReactNode }) {
  return <div><p className="font-semibold">{t}</p><div className="mt-1 text-muted-foreground">{children}</div></div>;
}
