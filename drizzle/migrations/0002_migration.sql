ALTER TABLE public.trend_videos ADD COLUMN transcript text, ADD COLUMN caption text, ADD COLUMN added_by uuid;
CREATE UNIQUE INDEX trend_videos_url_key ON public.trend_videos (url);
CREATE TABLE public.trend_refreshes (
  category text PRIMARY KEY,
  refreshed_at timestamptz NOT NULL DEFAULT now(),
  video_count int NOT NULL DEFAULT 0
);
GRANT SELECT ON public.trend_refreshes TO authenticated;
GRANT ALL ON public.trend_refreshes TO service_role;
ALTER TABLE public.trend_refreshes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "signed in read refreshes" ON public.trend_refreshes FOR SELECT TO authenticated USING (true);