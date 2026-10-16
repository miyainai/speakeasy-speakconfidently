export const CATEGORIES = [
  { id: "career", label: "Career & work", emoji: "💼" },
  { id: "tech", label: "Tech & AI", emoji: "🤖" },
  { id: "lifestyle", label: "Lifestyle", emoji: "🌿" },
  { id: "study", label: "Study & learning", emoji: "📚" },
  { id: "finance", label: "Money & finance", emoji: "💰" },
  { id: "beauty", label: "Beauty & style", emoji: "✨" },
] as const;

export const STYLES = ["storytime", "list", "hot take", "tutorial"] as const;
export const TONES = ["warm & friendly", "confident & direct", "funny", "calm & reflective"] as const;
export const HOOKS = ["bold claim", "question", "shocking number", "relatable pain"] as const;

export const PLATFORMS: Record<string, { label: string; className: string }> = {
  tiktok: { label: "TikTok", className: "bg-platform-tiktok text-ink-foreground" },
  youtube: { label: "YouTube Shorts", className: "bg-platform-youtube text-ink-foreground" },
  instagram: { label: "Instagram Reels", className: "bg-platform-instagram text-ink-foreground" },
  rednote: { label: "RedNote", className: "bg-platform-rednote text-ink-foreground" },
};

export const COMFORT = ["Very camera shy", "A bit nervous", "Getting there", "Pretty confident"];

export function categoryLabel(id: string | null | undefined) {
  return CATEGORIES.find((c) => c.id === id)?.label ?? id ?? "";
}

export function formatCount(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}K`;
  return String(n);
}

export function formatDuration(s: number) {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export type VideoAnalysis = {
  hook?: string;
  structure?: string[];
  wpm?: number;
  breaks?: string;
  phrasing?: string;
  effects?: string[];
  why?: string;
};

export type EditCue = { time: string; cue: string; prompt: string };
