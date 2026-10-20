<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Project rules
- Mobile and desktop use the same routes and account-backed queries; mobile navigation and capture reuse existing features to avoid divergent saved work.
- Signed-in pages live under `src/routes/_authenticated/` (client-only gate) — session is in browser storage.
- The top-level teleprompter page selects saved scripts and opens the existing script-specific recorder — recording stays in one implementation.
- AI calls go through `src/lib/ai/gateway.server.ts`, called only from auth-protected server functions in `*.functions.ts` — keeps keys server-side.
- Script writing separates original transcript evidence from secondary analysis through `reference-writing.ts`; the first available transcript in reference order anchors language so missing transcripts cannot masquerade as observed speech.
- Trend videos are stored in the `trend_videos` table with an `analysis` JSON column; scripts reference them via `source_video_ids` — so scripts can cite real examples.
- Video collections are user-owned rows; explicit script references override automatic category selection and are persisted as source video IDs so writing and recording use the same evidence.
- The studio reference library browses all account-accessible trend videos; collections are an optional filter, and transcript viewing never substitutes captions for spoken words.
- Script generation, duration estimates, and recorder pace share `delivery-insights.ts`; use transcript-backed reference medians and measured text height so reading speed follows the same evidence across the workflow.
- Trend scraping lives in `src/lib/trends.server.ts` (Apify via connector gateway); the scheduled route under `src/routes/api/public/jobs/` refreshes the stalest topics — spreads scraping cost.
- User-supplied TikTok links use the fetch-only `tiktok-direct.server.ts` reader before a single Apify fallback; validate every redirect and caption host to prevent arbitrary server requests.
- Video imports use subtitle text first and `video-transcription.server.ts` for accessible-media speech-to-text; completed speech alone populates transcripts, provenance/failures live in analysis JSON, and discovery refreshes never trigger audio transcription billing.
- The local transcription companion lives in `tools/local-transcriber` and runs independently on the user's computer; import reviewed text through the existing authenticated form rather than exposing a localhost listener or bundling Python into website hosting.
- Pin the local companion's PyAV dependency below version 16 until faster-whisper supports its changed decoder interface; this prevents audio decoding from failing despite successful model downloads.
