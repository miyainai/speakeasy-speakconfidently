import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, Circle, Download, Pause, Play, Square, FlipHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { scriptQuery } from "@/lib/queries";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/record/$scriptId")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Teleprompter — Speakeasy" },
      { name: "description", content: "Read your script over your camera and record." },
      { property: "og:title", content: "Teleprompter — Speakeasy" },
      { property: "og:description", content: "Read your script over your camera and record." },
    ],
  }),
  loader: ({ context, params }) => context.queryClient.ensureQueryData(scriptQuery(params.scriptId)),
  component: Recorder,
});

function Recorder() {
  const { scriptId } = Route.useParams();
  const { data: script } = useSuspenseQuery(scriptQuery(scriptId));
  const videoRef = useRef<HTMLVideoElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recRef = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const [speed, setSpeed] = useState(40); // px per second
  const [size, setSize] = useState(34);
  const [mirror, setMirror] = useState(true);
  const [scrolling, setScrolling] = useState(false);
  const [recording, setRecording] = useState(false);
  const [clip, setClip] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    navigator.mediaDevices
      .getUserMedia({ video: { width: 1080, height: 1920, facingMode: "user" }, audio: true })
      .then((s) => {
        streamRef.current = s;
        if (videoRef.current) videoRef.current.srcObject = s;
      })
      .catch(() => toast.error("Allow camera & microphone access to record."));
    return () => streamRef.current?.getTracks().forEach((t) => t.stop());
  }, []);

  useEffect(() => {
    if (!scrolling) return;
    let last = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const el = scrollRef.current;
      if (el) el.scrollTop += ((now - last) / 1000) * speed;
      last = now;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [scrolling, speed]);

  useEffect(() => {
    if (!recording) return;
    const t = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(t);
  }, [recording]);

  function start() {
    if (!streamRef.current) { toast.error("Camera not ready"); return; }
    chunks.current = [];
    setClip(null);
    setElapsed(0);
    const rec = new MediaRecorder(streamRef.current);
    rec.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
    rec.onstop = () => setClip(URL.createObjectURL(new Blob(chunks.current, { type: rec.mimeType })));
    rec.start();
    recRef.current = rec;
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
    setRecording(true);
    setScrolling(true);
  }
  function stop() {
    recRef.current?.stop();
    setRecording(false);
    setScrolling(false);
  }

  const lines = script.body.split("\n").filter((l) => l.trim());

  return (
    <div className="flex h-screen flex-col bg-ink text-ink-foreground">
      <div className="flex items-center gap-4 px-4 py-3">
        <Link to="/studio/$scriptId" params={{ scriptId }} className="flex items-center gap-1 text-sm opacity-80 hover:opacity-100"><ArrowLeft className="h-4 w-4" /> Script</Link>
        <p className="truncate font-display font-bold">{script.title}</p>
        {recording && <span className="ml-auto flex items-center gap-2 rounded-full bg-primary px-3 py-1 text-xs font-bold"><span className="h-2 w-2 rounded-full bg-primary-foreground animate-onair" /> REC {Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, "0")}</span>}
      </div>

      <div className="relative mx-auto aspect-[9/16] h-full max-h-[calc(100vh-150px)] overflow-hidden rounded-3xl">
        <video ref={videoRef} autoPlay muted playsInline className={cn("absolute inset-0 h-full w-full object-cover", mirror && "-scale-x-100")} />
        <div className="absolute inset-x-0 top-0 h-[55%] bg-gradient-to-b from-ink/85 via-ink/60 to-transparent" />
        <div ref={scrollRef} className="absolute inset-x-0 top-0 h-[55%] overflow-hidden px-6 pt-[20%]">
          {lines.map((l, i) =>
            /^\[.*\]$/.test(l.trim()) ? (
              <p key={i} className="my-3 text-center text-sm font-bold uppercase tracking-widest text-highlight">{l.trim().slice(1, -1)}</p>
            ) : (
              <p key={i} className="mb-4 text-center font-semibold leading-snug" style={{ fontSize: size }}>{l}</p>
            ),
          )}
          <div className="h-[60vh]" />
        </div>
        <div className="pointer-events-none absolute inset-x-0 top-[20%] h-px bg-primary/60" />
      </div>

      <div className="flex flex-wrap items-center justify-center gap-6 px-4 py-4">
        <label className="flex w-40 flex-col gap-1 text-xs opacity-80">Scroll speed<Slider value={[speed]} min={10} max={120} step={5} onValueChange={(v) => setSpeed(v[0] ?? 40)} /></label>
        <label className="flex w-40 flex-col gap-1 text-xs opacity-80">Text size<Slider value={[size]} min={20} max={56} step={2} onValueChange={(v) => setSize(v[0] ?? 34)} /></label>
        <Button variant="secondary" size="icon" onClick={() => setMirror(!mirror)} aria-label="Mirror"><FlipHorizontal /></Button>
        <Button variant="secondary" size="icon" onClick={() => setScrolling(!scrolling)} aria-label="Play or pause scroll">{scrolling ? <Pause /> : <Play />}</Button>
        {recording ? (
          <Button size="lg" onClick={stop}><Square /> Stop</Button>
        ) : (
          <Button size="lg" onClick={start}><Circle className="fill-current" /> Record</Button>
        )}
        {clip && (
          <Button asChild variant="secondary" size="lg">
            <a href={clip} download={`${script.title}.webm`}><Download /> Download take</a>
          </Button>
        )}
      </div>
    </div>
  );
}
