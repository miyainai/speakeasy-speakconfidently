import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { PLATFORMS } from "@/lib/constants";
import { importVideo } from "@/lib/trends.functions";
import { cn } from "@/lib/utils";

type Platform = "rednote" | "tiktok" | "youtube" | "instagram";

export function ImportVideoDialog({ open, onOpenChange, category }: { open: boolean; onOpenChange: (o: boolean) => void; category: string }) {
  const [platform, setPlatform] = useState<Platform>("rednote");
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [transcript, setTranscript] = useState("");
  const [views, setViews] = useState("");
  const [likes, setLikes] = useState("");
  const [duration, setDuration] = useState("120");
  const [busy, setBusy] = useState(false);
  const run = useServerFn(importVideo);
  const qc = useQueryClient();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await run({ data: { url, category, platform, title, transcript, views: Number(views) || 0, likes: Number(likes) || 0, durationSeconds: Number(duration) || 120 } });
      toast.success("Video analysed and added");
      await qc.invalidateQueries({ queryKey: ["trends"] });
      onOpenChange(false);
      setUrl(""); setTitle(""); setTranscript("");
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
        <form onSubmit={submit} className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {(Object.keys(PLATFORMS) as Platform[]).map((p) => (
              <button type="button" key={p} onClick={() => setPlatform(p)}
                className={cn("rounded-full border px-3 py-1 text-sm", platform === p ? "border-ink bg-ink text-ink-foreground" : "bg-background")}>
                {PLATFORMS[p]!.label}
              </button>
            ))}
          </div>
          <Input required type="url" placeholder="Link to the video" value={url} onChange={(e) => setUrl(e.target.value)} />
          <Input required placeholder="Title or first line" value={title} onChange={(e) => setTitle(e.target.value)} />
          <Textarea required minLength={20} rows={6} placeholder="Paste what they say (the script / subtitles)" value={transcript} onChange={(e) => setTranscript(e.target.value)} />
          <div className="grid grid-cols-3 gap-2">
            <Input inputMode="numeric" placeholder="Views" value={views} onChange={(e) => setViews(e.target.value)} />
            <Input inputMode="numeric" placeholder="Likes" value={likes} onChange={(e) => setLikes(e.target.value)} />
            <Input inputMode="numeric" placeholder="Seconds" value={duration} onChange={(e) => setDuration(e.target.value)} />
          </div>
          <Button type="submit" disabled={busy} className="w-full">
            {busy ? <><Loader2 className="animate-spin" /> Analysing…</> : "Analyse & add"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
