import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/AppShell";
import { CATEGORIES, COMFORT } from "@/lib/constants";
import { profileQuery, uid } from "@/lib/queries";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/onboarding")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Set up your studio — Speakeasy" },
      { name: "description", content: "Pick your topics and comfort level." },
      { property: "og:title", content: "Set up your studio — Speakeasy" },
      { property: "og:description", content: "Pick your topics and comfort level." },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(profileQuery),
  component: Onboarding,
});

function Onboarding() {
  const { data: profile } = useSuspenseQuery(profileQuery);
  const [topics, setTopics] = useState<string[]>(profile?.topics ?? []);
  const [comfort, setComfort] = useState(profile?.comfort_level ?? 1);
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const qc = useQueryClient();

  const toggle = (id: string) => setTopics((t) => (t.includes(id) ? t.filter((x) => x !== id) : [...t, id]));

  async function save() {
    setBusy(true);
    const id = await uid();
    const { error } = await supabase.from("profiles").upsert({ id, topics, comfort_level: comfort, onboarded: true });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    await qc.invalidateQueries({ queryKey: ["profile"] });
    navigate({ to: "/dashboard" });
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <Logo />
      <h1 className="mt-10 text-4xl font-extrabold">What do you want to talk about?</h1>
      <p className="mt-2 text-muted-foreground">Pick one or more. You can explore other topics anytime.</p>
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            onClick={() => toggle(c.id)}
            className={cn(
              "rounded-2xl border-2 p-4 text-left transition-all",
              topics.includes(c.id) ? "border-ink bg-highlight shadow-pop" : "border-border bg-card hover:border-ink",
            )}
          >
            <span className="text-2xl">{c.emoji}</span>
            <p className="mt-2 font-semibold">{c.label}</p>
          </button>
        ))}
      </div>

      <h2 className="mt-10 text-2xl font-bold">How do you feel on camera?</h2>
      <p className="mt-1 text-sm text-muted-foreground">No wrong answer — this just sets your starting pace.</p>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {COMFORT.map((label, i) => (
          <button
            key={label}
            onClick={() => setComfort(i)}
            className={cn(
              "rounded-2xl border-2 p-3 text-sm font-medium",
              comfort === i ? "border-ink bg-ink text-ink-foreground" : "border-border bg-card hover:border-ink",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <Button variant="pop" size="lg" className="mt-10" disabled={!topics.length || busy} onClick={save}>
        Show me what's trending
      </Button>
    </div>
  );
}
