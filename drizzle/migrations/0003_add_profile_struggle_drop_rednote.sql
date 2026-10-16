ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS struggle TEXT;
DELETE FROM public.trend_videos WHERE platform = 'rednote';