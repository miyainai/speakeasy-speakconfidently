"""Computer-only speech transcription. No hosted API, keys, or inbound server."""
import argparse
import json
from pathlib import Path
import tempfile
from urllib.parse import urlparse


def validate_url(value):
    parsed = urlparse(value)
    domains = ("instagram.com", "tiktok.com", "youtube.com", "youtu.be")
    host = (parsed.hostname or "").lower()
    if (parsed.scheme != "https" or parsed.username or parsed.password
            or parsed.port not in (None, 443)
            or not any(host == d or host.endswith("." + d) for d in domains)):
        raise ValueError("Use an HTTPS Instagram, TikTok, or YouTube video link.")
    return value


def download(url, directory):
    from yt_dlp import YoutubeDL
    options = {
        "format": "bestaudio/best",
        "outtmpl": str(directory / "media.%(ext)s"),
        "noplaylist": True,
        "playlistend": 1,
        "max_filesize": 500_000_000,
        "socket_timeout": 30,
        "retries": 1,
        "quiet": True,
    }
    with YoutubeDL(options) as downloader:
        info = downloader.extract_info(validate_url(url), download=True)
        if not info or info.get("_type") in ("playlist", "multi_video"):
            raise ValueError("Provide one video, not a playlist or profile.")
        media = Path(downloader.prepare_filename(info))
        if not media.is_file():
            raise ValueError("No video file was downloaded; try a local video file instead.")
        return media, {"url": url, "title": info.get("title"),
                       "duration_seconds": info.get("duration"),
                       "views": info.get("view_count"), "likes": info.get("like_count")}


def serialize_segments(segments):
    rows = [{"start": float(s.start), "end": float(s.end), "text": s.text.strip()}
            for s in segments if s.text.strip()]
    text = "\n".join(row["text"] for row in rows)
    if not text:
        raise ValueError("No speech was detected. No transcript was created.")
    return text, rows


def transcribe(media, model_name, language):
    from faster_whisper import WhisperModel
    model = WhisperModel(model_name, device="cpu", compute_type="int8")
    # Consume the entire lazy generator before creating any final transcript.
    segments, info = model.transcribe(str(media), language=language,
                                      vad_filter=True, beam_size=5)
    text, rows = serialize_segments(segments)
    return text, rows, info.language


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--url", help="One public Instagram Reel, TikTok, or YouTube video")
    source.add_argument("--file", type=Path, help="A video/audio file you have permission to use")
    parser.add_argument("--model", default="base.en", choices=["tiny.en", "base.en", "small.en", "medium.en"])
    parser.add_argument("--output", type=Path, default=Path("transcripts"))
    args = parser.parse_args()
    try:
        if args.url:
            validate_url(args.url)
        elif not args.file.is_file():
            raise ValueError("The audio/video file does not exist.")
        with tempfile.TemporaryDirectory(prefix="speakeasy-") as work:
            if args.url:
                media, metadata = download(args.url, Path(work))
            else:
                media, metadata = args.file, {"url": None, "title": args.file.stem}
            text, segments, language = transcribe(media, args.model, "en")
        args.output.mkdir(parents=True, exist_ok=True)
        (args.output / "transcript.txt").write_text(text + "\n", encoding="utf-8")
        (args.output / "transcript.json").write_text(json.dumps({
            **metadata, "transcript": text, "segments": segments,
            "language": language, "source": "local_audio", "model": args.model,
            "complete": True,
        }, indent=2), encoding="utf-8")
        print(f"Saved full spoken transcript to {args.output / 'transcript.txt'}")
        print("Speech recognition may contain errors. Review the words before using them.")
        if len(text) > 8000:
            print("This exceeds Speakeasy's current 8,000-character entry limit. "
                  "The local file is complete and was NOT shortened.")
    except Exception as error:
        parser.exit(1, f"Could not finish transcription: {error}\n"
                    "No new transcript was written. If the link is blocked, use --file "
                    "with a video you have permission to download.\n")


if __name__ == "__main__":
    main()