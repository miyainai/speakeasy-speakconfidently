import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, Circle, Download, Pause, Play, Square, FlipHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { scriptQuery, trendsQuery } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { deliveryInsights, scrollPixelsPerSecond, spokenWordCount } from "@/lib/delivery-insights";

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
  loader: async ({ context, params }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(scriptQuery(params.scriptId)),
      context.queryClient.ensureQueryData(trendsQuery),
    ]);
  },
  component: Recorder,
});

function Recorder() {
  const { scriptId } = Route.useParams();
  const { data: script } = useSuspenseQuery(scriptQuery(scriptId));
  const { data: trends } = useSuspenseQuery(trendsQuery);
  const delivery = deliveryInsights(trends.filter((video) => script.source_video_ids.includes(video.id)));
  const videoRef = useRef<HTMLVideoElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recRef = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const [speed, setSpeed] = useState(delivery.wpm); // words per minute
  const [spokenHeight, setSpokenHeight] = useState(0);
  const [size, setSize] = useState(34);
  const [mirror, setMirror] = useState(true);
  const [scrolling, setScrolling] = useState(false);
  const [recording, setRecording] = useState(false);
  const [clip, setClip] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const text = textRef.current;
    if (!text) return;
    const measure = () => setSpokenHeight(text.getBoundingClientRect().height);
    const observer = new ResizeObserver(measure);
    observer.observe(text);
    measure();
    return () => observer.disconnect();
  }, []);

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
    let position = scrollRef.current?.scrollTop ?? 0;
    const pixelsPerSecond = scrollPixelsPerSecond(speed, spokenHeight, spokenWordCount(script.body));
    const tick = (now: number) => {
      const el = scrollRef.current;
      position += ((now - last) / 1000) * pixelsPerSecond;
      if (el) el.scrollTop = position;
      last = now;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [scrolling, speed, spokenHeight, script.body]);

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
    <div className="recorder-layout flex h-dvh flex-col bg-ink text-ink-foreground">
      <div className="flex shrink-0 items-center gap-3 px-4 py-3">
        <Link to="/studio/$scriptId" params={{ scriptId }} className="flex shrink-0 items-center gap-1 text-sm opacity-80 hover:opacity-100"><ArrowLeft className="h-4 w-4" /> Script</Link>
        <p className="min-w-0 truncate font-display font-bold">{script.title}</p>
        {recording && <span className="ml-auto flex items-center gap-2 rounded-full bg-primary px-3 py-1 text-xs font-bold"><span className="h-2 w-2 rounded-full bg-primary-foreground animate-onair" /> REC {Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, "0")}</span>}
      </div>

      <div className="relative mx-auto w-full min-h-0 max-w-sm flex-1 overflow-hidden md:w-auto md:aspect-[9/16] md:max-w-none">
        <video ref={videoRef} autoPlay muted playsInline className={cn("absolute inset-0 h-full w-full object-cover", mirror && "-scale-x-100")} />
        <div className="absolute inset-x-0 top-0 h-[55%] bg-gradient-to-b from-ink/85 via-ink/60 to-transparent" />
        <div ref={scrollRef} className="absolute inset-x-0 top-0 h-[55%] overflow-hidden px-6 pt-[20%]">
          <div ref={textRef}>
          {lines.map((l, i) =>
            /^\[.*\]$/.test(l.trim()) ? (
              <p key={i} className="my-3 text-center text-sm font-bold uppercase tracking-widest text-highlight">{l.trim().slice(1, -1)}</p>
            ) : (
              <p key={i} className="mb-4 text-center font-semibold leading-snug" style={{ fontSize: size }}>{l}</p>
            ),
          )}
          </div>
          <div className="h-[60vh]" />
        </div>
        <div className="pointer-events-none absolute inset-x-0 top-[20%] h-px bg-primary/60" />
      </div>

      <div className="recorder-controls flex shrink-0 flex-wrap items-center justify-center gap-x-3 gap-y-4 px-4 py-4 md:gap-6">
        <label className="flex w-[calc(50%-0.75rem)] max-w-40 flex-col gap-2 text-xs opacity-80">Reading pace · {speed} wpm<span>{delivery.measuredCount ? "From reference insights" : "Default · no measured pace"}</span><Slider aria-label="Reading pace" value={[speed]} min={60} max={300} step={5} onValueChange={(v) => setSpeed(v[0] ?? delivery.wpm)} /></label>
        <label className="flex w-[calc(50%-0.75rem)] max-w-40 flex-col gap-2 text-xs opacity-80">Text size<Slider aria-label="Text size" value={[size]} min={20} max={56} step={2} onValueChange={(v) => setSize(v[0] ?? 34)} /></label>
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
