import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { PLATFORMS, categoryLabel } from "@/lib/constants";
import { importVideo } from "@/lib/trends.functions";
import { cn } from "@/lib/utils";

type Platform = "tiktok" | "youtube" | "instagram";

export function ImportVideoDialog({ open, onOpenChange, category, onAdded }: { open: boolean; onOpenChange: (o: boolean) => void; category: string; onAdded?: (url: string) => void }) {
  const [platform, setPlatform] = useState<Platform>("tiktok");
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [transcript, setTranscript] = useState("");
  const [views, setViews] = useState("");
  const [likes, setLikes] = useState("");
  const [duration, setDuration] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const run = useServerFn(importVideo);
  const qc = useQueryClient();
  const num = (s: string) => (s.trim() ? Number(s) || 0 : undefined);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const result = await run({ data: { url, category, platform, title, transcript, note, views: num(views), likes: num(likes), durationSeconds: num(duration) } });
      await qc.invalidateQueries({ queryKey: ["trends"] });
      if (result.hasTranscript) toast.success(`Video and spoken transcript saved to ${categoryLabel(category)}`);
      else toast.warning(result.transcriptWarning || "Video saved without a spoken transcript.", { duration: 10000 });
      onOpenChange(false);
      onAdded?.(url);
      setUrl(""); setTitle(""); setTranscript(""); setNote(""); setViews(""); setLikes(""); setDuration("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't add video");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader><DialogTitle className="font-display text-2xl">Add a video you loved</DialogTitle></DialogHeader>
        <p className="text-sm font-medium">Saving to {categoryLabel(category)}</p>
        <form onSubmit={submit} className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {(Object.keys(PLATFORMS) as Platform[]).map((p) => (
              <Button variant="outline" size="sm" type="button" key={p} onClick={() => setPlatform(p)}
                className={cn("rounded-full border px-3 py-1 text-sm", platform === p ? "border-ink bg-ink text-ink-foreground" : "bg-background")}>
                {PLATFORMS[p]?.label}
              </Button>
            ))}
          </div>
          <Input required type="url" inputMode="url" autoCapitalize="none" aria-label="Video link" placeholder="Link to the video" value={url} onChange={(e) => setUrl(e.target.value)} />
          <p className="text-xs text-muted-foreground">
            We'll retrieve spoken subtitles or transcribe accessible video audio, plus available title and stats. If the audio is blocked, we'll clearly mark the transcript as unavailable—not use the caption as speech.
          </p>
          <Textarea rows={3} placeholder="What do you want to learn from this one? (optional) e.g. how she opens, her pauses" value={note} onChange={(e) => setNote(e.target.value)} />
          <details className="rounded-2xl border p-3 text-sm">
            <summary className="cursor-pointer text-muted-foreground">Fill in details yourself (optional)</summary>
            <div className="mt-3 space-y-3">
              <Input placeholder="Title or first line" value={title} onChange={(e) => setTitle(e.target.value)} />
              <Textarea rows={5} placeholder="What they say (script / subtitles)" value={transcript} onChange={(e) => setTranscript(e.target.value)} />
              <div className="grid grid-cols-3 gap-2">
                <Input inputMode="numeric" placeholder="Views" value={views} onChange={(e) => setViews(e.target.value)} />
                <Input inputMode="numeric" placeholder="Likes" value={likes} onChange={(e) => setLikes(e.target.value)} />
                <Input inputMode="numeric" placeholder="Seconds" value={duration} onChange={(e) => setDuration(e.target.value)} />
              </div>
            </div>
          </details>
          <Button type="submit" disabled={busy} className="w-full">
            {busy ? <><Loader2 className="animate-spin" /> Retrieving transcript & analysing…</> : "Analyse & add"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
