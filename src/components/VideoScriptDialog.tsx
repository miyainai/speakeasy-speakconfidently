import { Copy, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type ScriptVideo = { title: string; transcript: string | null; caption: string | null; url: string | null };

export function VideoScriptDialog({ video, onClose }: { video: ScriptVideo | null; onClose: () => void }) {
  const transcript = video?.transcript?.trim();
  async function copy() {
    if (!transcript) return;
    try {
      await navigator.clipboard.writeText(transcript);
      toast.success("Script copied");
    } catch {
      toast.error("Couldn't copy. You can select the text instead.");
    }
  }
  return <Dialog open={!!video} onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-xl">
      <DialogHeader>
        <DialogTitle className="pr-6 leading-snug">{video?.title}</DialogTitle>
        <DialogDescription>Original video transcript</DialogDescription>
      </DialogHeader>
      {transcript ? <>
        <Button variant="outline" size="sm" onClick={copy}><Copy /> Copy script</Button>
        <p className="select-text whitespace-pre-wrap break-words text-sm leading-relaxed">{transcript}</p>
      </> : <p className="text-sm text-muted-foreground">The spoken script wasn't retrieved for this video. No full transcript is available.</p>}
      {!transcript && video?.caption && <section className="space-y-2 border-t pt-3">
        <h3 className="text-sm font-semibold">Creator caption · not the spoken script</h3>
        <p className="select-text whitespace-pre-wrap break-words text-sm text-muted-foreground">{video.caption}</p>
      </section>}
      {video?.url && <a href={video.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm font-semibold text-primary">Watch original <ExternalLink className="size-4" /></a>}
    </DialogContent>
  </Dialog>;
}