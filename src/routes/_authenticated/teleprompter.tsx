import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight, ScrollText, Video } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { scriptsQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/teleprompter")({
  head: () => ({
    meta: [
      { title: "Teleprompter scripts — Speakeasy" },
      { name: "description", content: "Choose a saved script to read on camera with Speakeasy's scrolling teleprompter." },
      { property: "og:title", content: "Teleprompter scripts — Speakeasy" },
      { property: "og:description", content: "Choose your script and start a talking-to-camera recording." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(scriptsQuery),
  component: Teleprompter,
});

function Teleprompter() {
  const { data: scripts } = useSuspenseQuery(scriptsQuery);

  return (
    <AppShell>
      <p className="text-sm font-semibold uppercase tracking-wider text-primary">Teleprompter</p>
      <h1 className="mt-2 text-4xl font-extrabold">Ready for your next take?</h1>
      {scripts.length > 0 ? (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {scripts.map((script) => (
            <div key={script.id} className="flex flex-col gap-4 rounded-lg border bg-card p-5">
              <ScrollText className="h-6 w-6 text-primary" />
              <div className="flex-1">
                <h2 className="break-words text-lg font-bold">{script.title}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{script.length_minutes} min · {script.style}</p>
              </div>
              <Button asChild variant="ink">
                <Link to="/record/$scriptId" params={{ scriptId: script.id }}><Video /> Open teleprompter</Link>
              </Button>
            </div>
          ))}
        </div>
      ) : (
        <div className="mt-12 space-y-5">
          <ScrollText className="h-10 w-10 text-primary" />
          <p className="text-lg text-muted-foreground">No scripts yet.</p>
          <Button asChild variant="pop">
            <Link to="/studio">Create a script <ArrowRight /></Link>
          </Button>
        </div>
      )}
    </AppShell>
  );
}