CREATE TABLE public.trend_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  video_id UUID NOT NULL REFERENCES public.trend_videos(id) ON DELETE CASCADE,
  views BIGINT NOT NULL DEFAULT 0,
  likes BIGINT NOT NULL DEFAULT 0,
  captured_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX trend_snapshots_video_id_idx ON public.trend_snapshots (video_id, captured_at DESC);
GRANT SELECT ON public.trend_snapshots TO authenticated;
GRANT ALL ON public.trend_snapshots TO service_role;
ALTER TABLE public.trend_snapshots ENABLE ROW LEVEL SECURITY;
CREATE POLICY "signed in read snapshots" ON public.trend_snapshots FOR SELECT TO authenticated USING (true);