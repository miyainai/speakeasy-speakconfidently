import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowRight, BarChart3, Lightbulb, PenLine, Video } from "lucide-react";
import { toast } from "sonner";
import hero from "@/assets/hero.jpg";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/AppShell";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Speakeasy — turn trends into talking videos you're proud of" },
      { name: "description", content: "Study what makes viral talking videos work, write your script, and record with a teleprompter. Built for the camera-shy." },
      { property: "og:title", content: "Speakeasy — creator studio for camera-shy speakers" },
      { property: "og:description", content: "Trends → ideas → script → teleprompter → edit prompts, for 2–4 minute talking videos." },
    ],
  }),
  component: Index,
});

const STEPS = [
  { icon: BarChart3, title: "Study what works", body: "Real trending talking videos from TikTok, YouTube and Instagram, broken down: hook, pace, pauses, effects." },
  { icon: Lightbulb, title: "Never run out of things to say", body: "An idea bank that fills itself with topics people actually want to hear about." },
  { icon: PenLine, title: "Script in your voice", body: "Pick length, style and tone. Get a script built on patterns from proven videos." },
  { icon: Video, title: "Hit record, read along", body: "A teleprompter over your camera, plus timestamped prompts for your edit." },
];

function Index() {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  // Guests get a silent temporary account so their practice and saved work
  // live on the backend from the first click — no sign-up wall.
  async function startPracticing() {
    setBusy(true);
    const { data } = await supabase.auth.getSession();
    if (data.session) {
      navigate({ to: "/dashboard" });
      return;
    }
    const { error } = await supabase.auth.signInAnonymously();
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    navigate({ to: "/onboarding" });
  }

  return (
    <div className="min-h-screen">
      <header className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Logo />
        <Button asChild variant="ink" size="sm">
          <Link to="/auth">Sign in</Link>
        </Button>
      </header>

      <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-12 md:grid-cols-[1.1fr_1fr] md:py-20">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border-2 border-ink bg-highlight px-3 py-1 text-xs font-bold uppercase tracking-wider text-highlight-foreground">
            <span className="h-2 w-2 rounded-full bg-primary animate-onair" /> On air in 3, 2, 1…
          </span>
           <h1 className="mt-6 text-4xl font-extrabold leading-[1.05] sm:text-5xl md:text-7xl">
            Say it on camera. <span className="text-primary">Like you mean it.</span>
          </h1>
          <p className="mt-6 max-w-lg text-lg text-muted-foreground">
            Speakeasy is a studio for 2–4 minute talking videos. It shows you what's working right now, hands you something worth saying, and walks you all the way to "record".
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Button variant="pop" size="lg" onClick={startPracticing} disabled={busy}>
              {busy ? "Setting up…" : "Start practicing"} <ArrowRight />
            </Button>
            <p className="text-sm text-muted-foreground">No sign-up needed — your work is saved either way.</p>
          </div>
        </div>
        <div className="relative">
           <div className="absolute -inset-1 -rotate-1 rounded-[2rem] bg-highlight md:-inset-3 md:-rotate-2" />
          <img src={hero} alt="Creator speaking confidently to a phone on a tripod" width={1024} height={1216} className="relative rounded-[1.75rem] border-2 border-ink object-cover shadow-pop" />
          <div className="absolute -bottom-5 left-6 rounded-2xl border-2 border-ink bg-card px-4 py-3 shadow-pop">
            <p className="text-xs text-muted-foreground">Your pace</p>
            <p className="font-display text-2xl font-bold">162 wpm ✓</p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-24">
        <div className="grid gap-4 md:grid-cols-4">
          {STEPS.map((s, i) => (
            <div key={s.title} className="rounded-3xl border bg-card p-6 shadow-card">
              <div className="flex items-center justify-between">
                <s.icon className="h-6 w-6 text-primary" />
                <span className="font-display text-sm font-bold text-muted-foreground">0{i + 1}</span>
              </div>
              <h3 className="mt-4 text-lg font-bold">{s.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{s.body}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
