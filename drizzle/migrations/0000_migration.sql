CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text,
  topics text[] NOT NULL DEFAULT '{}',
  comfort_level int NOT NULL DEFAULT 2,
  onboarded boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own profile select" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY "own profile insert" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY "own profile update" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id);

CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(NEW.email,'@',1)))
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END; $$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE TABLE public.ideas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  title text NOT NULL,
  notes text,
  category text,
  starred boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ideas TO authenticated;
GRANT ALL ON public.ideas TO service_role;
ALTER TABLE public.ideas ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own ideas" ON public.ideas FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.scripts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  idea_id uuid,
  title text NOT NULL,
  body text NOT NULL DEFAULT '',
  length_minutes int NOT NULL DEFAULT 3,
  style text,
  tone text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.scripts TO authenticated;
GRANT ALL ON public.scripts TO service_role;
ALTER TABLE public.scripts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own scripts" ON public.scripts FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.trend_videos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  platform text NOT NULL,
  category text NOT NULL,
  title text NOT NULL,
  creator text,
  url text,
  views bigint NOT NULL DEFAULT 0,
  likes bigint NOT NULL DEFAULT 0,
  duration_seconds int NOT NULL DEFAULT 120,
  style text,
  source text NOT NULL DEFAULT 'starter',
  analysis jsonb NOT NULL DEFAULT '{}'::jsonb,
  fetched_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.trend_videos TO authenticated;
GRANT ALL ON public.trend_videos TO service_role;
ALTER TABLE public.trend_videos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "signed in read trends" ON public.trend_videos FOR SELECT TO authenticated USING (true);

INSERT INTO public.trend_videos (platform, category, title, creator, views, likes, duration_seconds, style, analysis) VALUES
('tiktok','career','I quit my 6-figure job — here''s the math','@starter_career1',2400000,310000,165,'storytime','{"hook":"Opens on the number: ''I walked away from $120k.'' Curiosity gap in 2 seconds.","structure":["Shock number","Why I was unhappy","The math","What I do now","Lesson for you"],"wpm":168,"breaks":"Short pause after every number; one 2-second silence before the lesson.","phrasing":"Second-person questions (''Have you ever...?''), short sentences, numbers spoken slowly.","effects":["💸 emoji pop on salary","Zoom-in on punchline","Bold captions word-by-word"],"why":"Relatable fear + concrete numbers + vulnerable tone builds trust."}'),
('youtube','career','3 phrases that make you sound senior in meetings','@starter_career2',1800000,142000,138,'list','{"hook":"''Stop saying I think.'' Instant correction hook.","structure":["Bad habit","Phrase 1","Phrase 2","Phrase 3","Recap"],"wpm":175,"breaks":"Beat pause before each numbered phrase.","phrasing":"Before/after examples, repeated key phrase three times.","effects":["On-screen numbered list","Red X / green check","Light jump cuts"],"why":"Immediately useful, saveable, easy to repeat at work."}'),
('instagram','tech','The AI tool I use every single morning','@starter_tech1',950000,88000,142,'tutorial','{"hook":"Holds phone to camera: ''This saves me an hour a day.''","structure":["Promise","Show the tool","3 use cases","Honest downside"],"wpm":182,"breaks":"Pauses while screen recording plays.","phrasing":"Casual, ''okay so'' transitions, honest caveat at end.","effects":["Screen-record picture-in-picture","⚡ emoji on time saved","Arrow callouts"],"why":"Specific, daily-life utility and an honest downside feel trustworthy."}'),
('tiktok','tech','Unpopular opinion: you don''t need to learn to code','@starter_tech2',3100000,402000,180,'hot take','{"hook":"Hot take stated as the first sentence, direct eye contact.","structure":["Hot take","Common belief","Counter-evidence","Nuance","Question to viewers"],"wpm":160,"breaks":"Deliberate 1s pauses after controversial lines.","phrasing":"Confident declaratives, ends with an open question to drive comments.","effects":["🔥 emoji on take","Text overlay of the opinion","Subtle zoom"],"why":"Debate drives comments; nuance avoids backlash."}'),
('rednote','lifestyle','How I romanticize a slow Sunday','@starter_life1',620000,91000,150,'storytime','{"hook":"Soft-spoken: ''This is your sign to slow down.''","structure":["Invitation","Morning ritual","One small joy","Reflection"],"wpm":140,"breaks":"Long natural pauses, calm breathing.","phrasing":"Sensory words, gentle second-person.","effects":["Warm filter","☕🌿 emoji stickers","Soft background music"],"why":"Aspirational calm; viewers save it as comfort content."}'),
('youtube','lifestyle','I tried waking up at 5am for 30 days','@starter_life2',2200000,170000,210,'storytime','{"hook":"Shows day-1 vs day-30 face in the first 3 seconds.","structure":["Challenge","Week 1 struggle","Turning point","Results","Would I recommend?"],"wpm":165,"breaks":"Pause before results reveal.","phrasing":"Honest, self-deprecating humour.","effects":["Day counter overlay","😴 → 😎 emoji","Quick montage cut"],"why":"Challenge format with a payoff keeps people watching to the end."}'),
('tiktok','study','How I memorized 200 words in a week','@starter_study1',1400000,210000,128,'tutorial','{"hook":"''Your flashcards are wrong.''","structure":["Problem","Method","Demo","Results"],"wpm":178,"breaks":"Pause after method name.","phrasing":"Imperatives, numbered steps.","effects":["Whiteboard text","✅ emoji per step","Speed ramp"],"why":"Clear method + proof result; highly saveable."}'),
('rednote','study','The night routine that fixed my grades','@starter_study2',540000,76000,175,'list','{"hook":"Shows report card, then face.","structure":["Before","5 habits","After"],"wpm":155,"breaks":"Breath pause between habits.","phrasing":"Warm, big-sister tone.","effects":["Numbered stickers","📚 emoji","Soft captions"],"why":"Transformation + relatable student pain."}'),
('instagram','finance','Why I don''t keep my savings in the bank','@starter_fin1',1700000,120000,155,'hot take','{"hook":"''Your bank is quietly making you poorer.''","structure":["Claim","Inflation explained","What I do instead","Disclaimer"],"wpm":170,"breaks":"Pause after each percentage.","phrasing":"Simple analogies, one number per sentence.","effects":["📉 chart overlay","💰 emoji","Highlighted numbers"],"why":"Fear of loss + simple explanation; shareable."}'),
('tiktok','finance','My exact budget at 25 (no gatekeeping)','@starter_fin2',2600000,330000,190,'list','{"hook":"''Here is every dollar I spent last month.''","structure":["Income","Fixed costs","Fun money","Savings","What I''d change"],"wpm":172,"breaks":"Short pauses at each category.","phrasing":"Transparent, ''no gatekeeping'' framing.","effects":["Pie chart graphic","Category emoji","Fast captions"],"why":"Radical transparency invites comparison and comments."}'),
('youtube','beauty','The 5-minute makeup I wear to every interview','@starter_beauty1',880000,64000,175,'tutorial','{"hook":"Bare face to finished in a 1-second split.","structure":["Result first","Step 1-5","Confidence tip"],"wpm":158,"breaks":"Pauses while applying.","phrasing":"Reassuring, ''you don''t need to be good at makeup''.","effects":["Split-screen","✨ sparkle effect","Product name labels"],"why":"Result-first hook + reassurance lowers the barrier."}'),
('rednote','beauty','Things I stopped buying that changed my skin','@starter_beauty2',730000,99000,160,'list','{"hook":"Throws products into a bin on beat.","structure":["Hook","4 products I stopped","What I use now"],"wpm":162,"breaks":"Beat drop pause before each item.","phrasing":"Honest anti-haul framing.","effects":["❌ stickers","Before/after skin close-up","Beat-synced cuts"],"why":"Anti-consumer honesty is trusted; saves money."}');