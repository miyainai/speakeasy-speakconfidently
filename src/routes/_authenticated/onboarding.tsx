import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { AnimatePresence, motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import { ArrowLeft, Compass, Telescope } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Logo } from "@/components/AppShell";
import { CATEGORIES, COMFORT, STRUGGLES } from "@/lib/constants";
import { profileQuery, uid } from "@/lib/queries";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/onboarding")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Set up your studio — Speakeasy" },
      { name: "description", content: "Three quick questions to shape your creator studio." },
      { property: "og:title", content: "Set up your studio — Speakeasy" },
      { property: "og:description", content: "Three quick questions to shape your creator studio." },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(profileQuery),
  component: Onboarding,
});

/** Card that tilts in 3D toward the cursor — pure CSS perspective, no WebGL. */
function TiltCard({
  selected,
  onClick,
  children,
  className,
}: {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const mx = useMotionValue(0.5);
  const my = useMotionValue(0.5);
  const rotateX = useSpring(useTransform(my, [0, 1], [7, -7]), { stiffness: 250, damping: 22 });
  const rotateY = useSpring(useTransform(mx, [0, 1], [-7, 7]), { stiffness: 250, damping: 22 });

  return (
    <motion.button
      ref={ref}
      type="button"
      onClick={onClick}
      onMouseMove={(e) => {
        const r = ref.current?.getBoundingClientRect();
        if (!r) return;
        mx.set((e.clientX - r.left) / r.width);
        my.set((e.clientY - r.top) / r.height);
      }}
      onMouseLeave={() => {
        mx.set(0.5);
        my.set(0.5);
      }}
      whileTap={{ scale: 0.97 }}
      style={{ rotateX, rotateY, transformStyle: "preserve-3d" }}
      className={cn(
        "rounded-3xl border-2 p-5 text-left transition-colors [transform-perspective:800px]",
        selected ? "border-ink bg-highlight shadow-pop" : "border-border bg-card hover:border-ink",
        className,
      )}
    >
      <span style={{ transform: "translateZ(24px)", display: "block" }}>{children}</span>
    </motion.button>
  );
}

const stepMotion = {
  initial: { opacity: 0, y: 40, scale: 0.98 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, y: -40, scale: 0.98 },
  transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] as const },
};

function Onboarding() {
  const { data: profile } = useSuspenseQuery(profileQuery);
  const [step, setStep] = useState(0);
  const [struggle, setStruggle] = useState<string | null>(profile?.struggle ?? null);
  const [comfort, setComfort] = useState<number | null>(profile?.onboarded ? profile.comfort_level : null);
  const [topics, setTopics] = useState<string[]>(profile?.topics ?? []);
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const qc = useQueryClient();

  const toggle = (id: string) => setTopics((t) => (t.includes(id) ? t.filter((x) => x !== id) : [...t, id]));

  // Classification: shy or unsure users start with a broad trend feed;
  // confident users with clear topics go straight to a deep dive.
  const mode = comfort !== null && comfort >= 2 && topics.length > 0 ? "deep-dive" : "explore";

  async function save() {
    setBusy(true);
    const id = await uid();
    const { error } = await supabase.from("profiles").upsert({
      id,
      topics,
      comfort_level: comfort ?? 1,
      struggle,
      onboarded: true,
    });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    await qc.invalidateQueries({ queryKey: ["profile"] });
    navigate({ to: "/dashboard" });
  }

  const canNext = step === 0 ? struggle !== null : step === 1 ? comfort !== null : topics.length > 0;

  return (
    <div className="flex min-h-screen flex-col px-4 py-6">
      <div className="mx-auto flex w-full max-w-3xl items-center justify-between">
        <Logo />
        <div className="flex gap-1.5">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className={cn("h-1.5 w-8 rounded-full transition-colors", i <= step ? "bg-primary" : "bg-border")} />
          ))}
        </div>
      </div>

      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center py-8">
        <AnimatePresence mode="wait">
          {step === 0 && (
            <motion.section key="s0" {...stepMotion}>
              <p className="text-sm font-semibold uppercase tracking-wider text-primary">Question 1 of 3</p>
              <h1 className="mt-2 text-4xl font-extrabold sm:text-5xl">What's the hardest part of talking on camera?</h1>
              <p className="mt-3 text-lg text-muted-foreground">Be honest — this shapes what we teach you first.</p>
              <div className="mt-8 grid gap-3 sm:grid-cols-2">
                {STRUGGLES.map((s) => (
                  <TiltCard key={s.id} selected={struggle === s.id} onClick={() => setStruggle(s.id)}>
                    <span className="text-3xl">{s.emoji}</span>
                    <p className="mt-2 text-lg font-bold">{s.label}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{s.hint}</p>
                  </TiltCard>
                ))}
              </div>
            </motion.section>
          )}

          {step === 1 && (
            <motion.section key="s1" {...stepMotion}>
              <p className="text-sm font-semibold uppercase tracking-wider text-primary">Question 2 of 3</p>
              <h1 className="mt-2 text-4xl font-extrabold sm:text-5xl">How do you feel about hitting record?</h1>
              <p className="mt-3 text-lg text-muted-foreground">No wrong answer — this sets your starting pace.</p>
              <div className="mt-8 grid gap-3 sm:grid-cols-2">
                {COMFORT.map((label, i) => (
                  <TiltCard key={label} selected={comfort === i} onClick={() => setComfort(i)}>
                    <span className="text-3xl">{["🫣", "😬", "🙂", "😎"][i]}</span>
                    <p className="mt-2 text-lg font-bold">{label}</p>
                  </TiltCard>
                ))}
              </div>
            </motion.section>
          )}

          {step === 2 && (
            <motion.section key="s2" {...stepMotion}>
              <p className="text-sm font-semibold uppercase tracking-wider text-primary">Question 3 of 3</p>
              <h1 className="mt-2 text-4xl font-extrabold sm:text-5xl">What do you want to talk about?</h1>
              <p className="mt-3 text-lg text-muted-foreground">Pick one or more. Not sure? Pick anything — you can explore later.</p>
              <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {CATEGORIES.map((c) => (
                  <TiltCard key={c.id} selected={topics.includes(c.id)} onClick={() => toggle(c.id)}>
                    <span className="text-3xl">{c.emoji}</span>
                    <p className="mt-2 font-bold">{c.label}</p>
                  </TiltCard>
                ))}
              </div>
            </motion.section>
          )}

          {step === 3 && (
            <motion.section key="s3" {...stepMotion} className="text-center">
              <motion.div
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: "spring", stiffness: 200, damping: 15, delay: 0.15 }}
                className="mx-auto flex h-24 w-24 items-center justify-center rounded-3xl bg-onair text-primary-foreground shadow-pop"
              >
                {mode === "explore" ? <Compass className="h-12 w-12" /> : <Telescope className="h-12 w-12" />}
              </motion.div>
              <h1 className="mt-8 text-4xl font-extrabold sm:text-5xl">
                {mode === "explore" ? "You're an Explorer" : "You're a Deep-Diver"}
              </h1>
              <p className="mx-auto mt-4 max-w-md text-lg text-muted-foreground">
                {mode === "explore"
                  ? "We'll start you with a broad feed of what's working across topics, so you can find your voice by watching what wins."
                  : "You know your topics — we'll take you straight into a deep dive on what's winning in your niche."}
              </p>
            </motion.section>
          )}
        </AnimatePresence>
      </div>

      <div className="mx-auto flex w-full max-w-3xl items-center justify-between pb-4">
        <button
          onClick={() => setStep((s) => Math.max(0, s - 1))}
          className={cn("flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground", step === 0 && "invisible")}
        >
          <ArrowLeft className="h-4 w-4" /> Back
        </button>
        {step < 3 ? (
          <button
            onClick={() => canNext && setStep((s) => s + 1)}
            disabled={!canNext}
            className="rounded-full bg-ink px-8 py-3 font-semibold text-ink-foreground shadow-pop transition hover:-translate-y-0.5 disabled:opacity-40 disabled:shadow-none disabled:hover:translate-y-0"
          >
            Continue
          </button>
        ) : (
          <button
            onClick={save}
            disabled={busy}
            className="rounded-full bg-primary px-8 py-3 font-semibold text-primary-foreground shadow-pop transition hover:-translate-y-0.5 disabled:opacity-40"
          >
            {busy ? "Setting up…" : "Enter your studio"}
          </button>
        )}
      </div>
    </div>
  );
}
