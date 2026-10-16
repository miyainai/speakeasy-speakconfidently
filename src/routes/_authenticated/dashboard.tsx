import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Eye, Heart, Clock, Gauge, Sparkles } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CATEGORIES, PLATFORMS, formatCount, formatDuration, type VideoAnalysis } from "@/lib/constants";
import { profileQuery, trendsQuery } from "@/lib/queries";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Trend dashboard — Speakeasy" },
      { name: "description", content: "What's working in talking videos in your topics right now." },
      { property: "og:title", content: "Trend dashboard — Speakeasy" },
      { property: "og:description", content: "What's working in talking videos in your topics right now." },
    ],
  }),
  loader: async ({ context }) => {
    const profile = await context.queryClient.ensureQueryData(profileQuery);
    if (!profile?.onboarded) throw redirect({ to: "/onboarding" });
    await context.queryClient.ensureQueryData(trendsQuery);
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
  const [cat, setCat] = useState<string>(profile?.topics?.[0] ?? "career");
  const [open, setOpen] = useState<Video | null>(null);

  const list = useMemo(() => videos.filter((v) => v.category === cat), [videos, cat]);
  const stats = useMemo(() => {
    if (!list.length) return null;
    const a = list.map((v) => v.analysis as VideoAnalysis);
    const avgWpm = Math.round(a.reduce((s, x) => s + (x.wpm ?? 0), 0) / a.length);
    const avgLen = Math.round(list.reduce((s, v) => s + v.duration_seconds, 0) / list.length);
    const styles: Record<string, number> = {};
    list.forEach((v) => v.style && (styles[v.style] = (styles[v.style] ?? 0) + 1));
    return { avgWpm, avgLen, styles };
  }, [list]);

  const mine = profile?.topics ?? [];
  const ordered = [...CATEGORIES].sort((x, y) => Number(mine.includes(y.id)) - Number(mine.includes(x.id)));

  return (
    <AppShell>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-primary">Trend dashboard</p>
          <h1 className="text-4xl font-extrabold">What's working right now</h1>
        </div>
        <Button asChild variant="ink"><Link to="/ideas"><Sparkles /> Turn into ideas</Link></Button>
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        {ordered.map((c) => (
          <button key={c.id} onClick={() => setCat(c.id)}
            className={cn("rounded-full border-2 px-4 py-1.5 text-sm font-medium",
              cat === c.id ? "border-ink bg-ink text-ink-foreground" : "border-border bg-card hover:border-ink")}>
            {c.emoji} {c.label}{mine.includes(c.id) && cat !== c.id ? " •" : ""}
          </button>
        ))}
      </div>

      {stats && (
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          <Stat icon={Clock} label="Typical length" value={formatDuration(stats.avgLen)} />
          <Stat icon={Gauge} label="Average pace" value={`${stats.avgWpm} wpm`} />
          <div className="rounded-3xl border bg-card p-5 shadow-card">
            <p className="text-sm text-muted-foreground">Winning styles</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {Object.entries(stats.styles).map(([s, n]) => (
                <span key={s} className="rounded-full bg-highlight px-3 py-1 text-sm font-semibold text-highlight-foreground">{s} ×{n}</span>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {list.map((v) => {
          const a = v.analysis as VideoAnalysis;
          const p = PLATFORMS[v.platform];
          return (
            <button key={v.id} onClick={() => setOpen(v)} className="rounded-3xl border bg-card p-5 text-left shadow-card transition hover:-translate-y-0.5 hover:border-ink">
              <div className="flex items-center gap-2">
                <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", p?.className)}>{p?.label ?? v.platform}</span>
                <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs">{v.style}</span>
                {v.source === "starter" && <span className="ml-auto text-xs text-muted-foreground">starter example</span>}
              </div>
              <h3 className="mt-3 text-lg font-bold leading-snug">{v.title}</h3>
              <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">🎣 {a.hook}</p>
              <div className="mt-4 flex gap-4 text-sm text-muted-foreground">
                <span className="flex items-center gap-1"><Eye className="h-4 w-4" />{formatCount(v.views)}</span>
                <span className="flex items-center gap-1"><Heart className="h-4 w-4" />{formatCount(v.likes)}</span>
                <span className="flex items-center gap-1"><Clock className="h-4 w-4" />{formatDuration(v.duration_seconds)}</span>
                <span className="flex items-center gap-1"><Gauge className="h-4 w-4" />{a.wpm} wpm</span>
              </div>
            </button>
          );
        })}
        {!list.length && <p className="text-muted-foreground">No videos in this topic yet.</p>}
      </div>

      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-xl">
          {open && <Breakdown v={open} />}
        </DialogContent>
      </Dialog>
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
  return (
    <>
      <DialogHeader><DialogTitle className="font-display text-2xl">{v.title}</DialogTitle></DialogHeader>
      <div className="space-y-4 text-sm">
        <Row t="🎣 Hook (first 3 seconds)">{a.hook}</Row>
        <Row t="🧱 Structure">
          <ol className="list-decimal space-y-0.5 pl-5">{a.structure?.map((s) => <li key={s}>{s}</li>)}</ol>
        </Row>
        <Row t="⏱ Pace">{a.wpm} words per minute</Row>
        <Row t="⏸ Breaks & pauses">{a.breaks}</Row>
        <Row t="🗣 How it's written">{a.phrasing}</Row>
        <Row t="🎬 On-screen effects">
          <div className="flex flex-wrap gap-2">{a.effects?.map((e) => <span key={e} className="rounded-full bg-secondary px-2.5 py-1">{e}</span>)}</div>
        </Row>
        <div className="rounded-2xl bg-highlight p-4 text-highlight-foreground"><p className="font-semibold">Why it worked</p><p className="mt-1">{a.why}</p></div>
      </div>
    </>
  );
}

function Row({ t, children }: { t: string; children: React.ReactNode }) {
  return <div><p className="font-semibold">{t}</p><div className="mt-1 text-muted-foreground">{children}</div></div>;
}
