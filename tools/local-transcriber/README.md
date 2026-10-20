# Speakeasy: local spoken transcripts

Runs **yt-dlp + faster-whisper on your own computer**. There is no transcript API key, subscription, or per-transcript credit charge. Your computer supplies the processing power. This is a separate computer-run tool, not an automatic replacement for the live website importer.

## First setup

Install Python 3.11 or 3.12 from https://www.python.org/downloads/. Download this project's source from Lovable or its connected GitHub repository, then open a terminal in `tools/local-transcriber`.

macOS/Linux:

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
```

Windows PowerShell (activation is not required):

```powershell
py -3.12 -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
```

The first transcription downloads the open-source model weights. Later runs reuse them. No GPU is required; processing uses your CPU. `base.en` is the default English model; `small.en` can improve recognition but takes more time and memory.

## Open the easy-to-use window

After setup, start the desktop window:

macOS/Linux: `python app.py`

Windows PowerShell: `.venv\Scripts\python.exe app.py`

1. Paste a public Reel/TikTok/YouTube link **or** select a video/audio file.
2. Click **Create spoken transcript**. The window shows downloading/listening progress. Keep it open until the full transcript appears.
3. Review the words, then click **Copy transcript** or **Save transcript**.
4. Paste the words into the optional **What they say** box when adding the video in Speakeasy.

The window is a computer app, not a web page. Python's standard Tk window support is required (included with most python.org desktop installers; on Ubuntu/Debian install `python3-tk`). Setup still requires the one-time commands above; this is not yet a packaged one-click installer.

## Transcribe one video from the terminal

macOS/Linux:

```bash
python transcribe.py --url "https://www.instagram.com/reel/REPLACE_WITH_REAL_ID/" --output transcripts/my-reel
```

Windows:

```powershell
.venv\Scripts\python.exe transcribe.py --url "https://www.instagram.com/reel/REPLACE_WITH_REAL_ID/" --output transcripts/my-reel
```

You can use a public TikTok or YouTube video link instead. Only use content you have permission to access and follow the platform's terms. Public links can still fail because of login walls, removed videos, rate limits, or platform changes. This tool does not circumvent access controls or collect login cookies.

If a link cannot be downloaded, supply an audio/video file you are authorized to use:

```bash
python transcribe.py --file "/path/to/my-video.mp4" --model small.en --output transcripts/my-video
```

## Use the words in Speakeasy

1. Open the generated `transcript.txt` and review the recognition for mistakes.
2. In Speakeasy, open **Add a video you loved**, enter the original video link, and expand the optional manual details.
3. Paste the text into **What they say (script / subtitles)**, add your learning note if desired, then save.

The transcript comes from the audio, never from the creator's post caption. `transcript.json` also contains timestamped segments and available download metadata. The website currently accepts at most 8,000 characters of pasted transcript; longer outputs are preserved locally and explicitly flagged rather than silently shortened.

**Cost boundary:** local downloading/transcription uses no paid API. The existing website may still use Apify to retrieve metadata and Lovable AI to analyze the imported text or write new scripts. This tool does not disable those separate services, automatically sync files, or process phone links while your computer is off. Downloaded video files are temporary and removed after processing; transcript output remains on your computer.

## Tests

```bash
python -m unittest discover -s . -p 'test_*.py'
```

Upstream projects: https://github.com/yt-dlp/yt-dlp and https://github.com/SYSTRAN/faster-whisper.

## Verification limits

The transcript safety tests run independently of the speech model. Desktop window testing requires Tk support. A real Instagram-link success rate and operation on your computer still need to be checked; public-link access is not guaranteed.