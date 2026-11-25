DROP POLICY IF EXISTS "signed in read trends" ON public.trend_videos;
CREATE POLICY "signed in read trends" ON public.trend_videos FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "signed in read snapshots" ON public.trend_snapshots;
CREATE POLICY "signed in read snapshots" ON public.trend_snapshots FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "signed in read refreshes" ON public.trend_refreshes;
CREATE POLICY "signed in read refreshes" ON public.trend_refreshes FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);