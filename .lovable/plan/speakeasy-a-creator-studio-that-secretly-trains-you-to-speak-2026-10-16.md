# Speakeasy — a creator studio that secretly trains you to speak on camera

Working name: **Speakeasy** (easy to change). English only, sign-in required, focused on 2–4 minute talking-to-camera videos.

## The idea in one line
It looks like a video workflow tool (trends → idea → script → record → edit prompts). Underneath, it keeps giving you real things to talk about and helps you practise saying them out loud.

## Where the trend data comes from (real examples, not made up)
Research shows ready-made services that pull real videos, view counts and transcripts:
- **ScraperSocial / CreatorCrawl** — one key covers TikTok, Instagram Reels and YouTube (trending feeds, keyword search, transcripts) [3](https://github.com/nikhonit/social-media-api-skills/tree/main), [4](https://api.creatorcrawl.com/docs)
- **Apify** — what tools like IGFU Scraper use for Reels/TikTok/Shorts transcripts [7](https://github.com/afaqisme/igfu-scraper)
- **YouTube Shorts** — also possible through the free official YouTube search.
- **RedNote** — no reliable hosted option; the open tools need a phone login (QR scan). Plan: a "paste RedNote links" import + a hand-picked starter set, labelled as such.

Flow: real videos + real transcripts are fetched → AI breaks each one down → stored so the dashboard loads instantly and costs stay low. The AI only *analyses* real examples; scripts it writes always cite which real videos they borrow patterns from.

## Pages
1. **Welcome + sign in**
2. **Onboarding** — pick your topics (e.g. career, tech, beauty, study, finance, lifestyle) and your comfort level on camera.
3. **Trend dashboard** (personalised to your topics, switchable anytime)
   - Top videos with views/likes, platform, length
   - Per category: hot topics, typical length, styles (storytime, list, hot take, tutorial)
   - Video breakdown: hook (first 3 seconds), structure, words per minute, pauses/breaks, phrasing tricks, on-screen emojis/text/effects, "why it worked"
4. **Idea bank** — jot ideas, tag them, star favourites, "Inspire me" button pulls ideas from trends.
5. **Script studio** — turn an idea into a script with filters: length (2/3/4 min), style, tone, hook type. Shows which trending videos it learned from. Edit freely.
6. **Teleprompter (字幕滚动)** — script scrolls over your webcam, adjustable speed/text size, record and download the video.
7. **Edit prompts** — timestamped list of what to add where (emoji pops, captions, zooms, b-roll), each as a copy-ready prompt for ChatGPT / CapCut / other AI video tools.

## 3-day build order
- **Day 1:** look & feel, sign-in, onboarding, idea bank, dashboard with starter data.
- **Day 2:** live trend fetching + AI breakdowns, script studio.
- **Day 3:** teleprompter + recording, edit prompts, polish for the demo.

## What I need from you
- Pick a data service (ScraperSocial is the simplest: one key, free trial credits). You'll paste the key when we get there.

## Technical details
- Lovable Cloud for sign-in (email + Google), tables: profiles, trend_videos, video_analyses, ideas, scripts.
- Server functions call the scraping service; results cached in the database.
- Lovable AI for breakdowns, script writing and edit prompts (structured output).
- Teleprompter uses browser camera + MediaRecorder, recording stays on device.
