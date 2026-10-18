import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { LayoutDashboard, Lightbulb, PenLine, LogOut, Save, ScrollText } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const NAV = [
  { to: "/dashboard", label: "Trends", icon: LayoutDashboard },
  { to: "/ideas", label: "Idea bank", icon: Lightbulb },
  { to: "/studio", label: "Script studio", icon: PenLine },
  { to: "/teleprompter", label: "Teleprompter", icon: ScrollText },
] as const;

export function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2 font-display text-xl font-extrabold">
      <span className="relative flex h-3 w-3">
        <span className="absolute inset-0 rounded-full bg-primary animate-onair" />
      </span>
      Speakeasy
    </Link>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [isGuest, setIsGuest] = useState(false);
  const [claimOpen, setClaimOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setIsGuest(!!data.user?.is_anonymous));
    const { data } = supabase.auth.onAuthStateChange((_e, session) => {
      setIsGuest(!!session?.user?.is_anonymous);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  // Guests keep all their work; claiming attaches a real email/password to
  // the same account so nothing is lost.
  async function claimAccount(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ email, password });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Check your email to confirm — your progress is safe either way.");
    setClaimOpen(false);
  }

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b bg-background/85 backdrop-blur">
        <div className="mx-auto flex min-h-16 max-w-6xl flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2 sm:gap-x-6">
          <Logo />
            <nav aria-label="Main navigation" className="hidden flex-1 items-center gap-1 md:flex">
            {NAV.map((n) => (
              <Link
                key={n.to}
                to={n.to}
                className="flex items-center gap-2 rounded-full px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-foreground"
                activeProps={{ className: "bg-ink text-ink-foreground hover:bg-ink hover:text-ink-foreground" }}
              >
                <n.icon className="h-4 w-4" />
                <span className="hidden sm:inline">{n.label}</span>
              </Link>
            ))}
          </nav>
           <div className="ml-auto flex items-center gap-2 md:ml-0">
           {isGuest && (
            <Button variant="pop" size="sm" onClick={() => setClaimOpen(true)}>
              <Save /> <span className="hidden sm:inline">Save my progress</span>
            </Button>
          )}
           <Button variant="ghost" size="sm" onClick={signOut} aria-label="Sign out" title="Sign out">
            <LogOut /> <span className="hidden sm:inline">Sign out</span>
          </Button>
           </div>
        </div>
      </header>
      <main className="app-content mx-auto max-w-6xl px-4 pt-6 pb-28 md:py-8">{children}</main>
      <nav aria-label="Phone navigation" className="mobile-navigation fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t bg-background/95 px-2 pt-2 backdrop-blur md:hidden">
        {NAV.map((n) => (
          <Link key={n.to} to={n.to} className="flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1 text-[11px] font-semibold text-muted-foreground hover:bg-secondary" activeProps={{ className: "bg-secondary text-primary" }}>
            <n.icon className="h-5 w-5" />
            <span>{n.label === "Script studio" ? "Scripts" : n.label === "Idea bank" ? "Ideas" : n.label}</span>
          </Link>
        ))}
      </nav>

      <Dialog open={claimOpen} onOpenChange={setClaimOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Save your progress</DialogTitle>
            <DialogDescription>
              You're practicing as a guest. Add an email and password to keep your scripts, ideas and recordings tied to you — everything you've done carries over.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={claimAccount} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="claim-email">Email</Label>
              <Input id="claim-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="claim-password">Password</Label>
              <Input id="claim-password" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? "Saving…" : "Keep my work"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
