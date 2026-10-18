CREATE TABLE public.video_collections (
  user_id uuid NOT NULL,
  video_id uuid NOT NULL REFERENCES public.trend_videos(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, video_id)
);
GRANT SELECT, INSERT, DELETE ON public.video_collections TO authenticated;
GRANT ALL ON public.video_collections TO service_role;
ALTER TABLE public.video_collections ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own collected videos" ON public.video_collections FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Collect own videos" ON public.video_collections FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Remove own collected videos" ON public.video_collections FOR DELETE TO authenticated USING (auth.uid() = user_id);