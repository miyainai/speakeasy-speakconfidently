import unittest
from types import SimpleNamespace
from transcribe import serialize_segments, validate_url


class LocalTranscriptionTests(unittest.TestCase):
    def test_supported_public_platforms(self):
        for url in ("https://www.instagram.com/reel/abc/", "https://vm.tiktok.com/abc/", "https://youtu.be/abc"):
            self.assertEqual(validate_url(url), url)

    def test_rejects_non_platform_and_local_urls(self):
        for url in ("http://instagram.com/reel/a", "https://localhost/a", "https://instagram.com.evil.test/a", "https://user:pass@instagram.com/a"):
            with self.assertRaises(ValueError):
                validate_url(url)

    def test_full_transcript_is_not_truncated_at_app_limit(self):
        words = "spoken words " * 1000
        text, segments = serialize_segments(iter([
            SimpleNamespace(start=0, end=60, text=words),
            SimpleNamespace(start=60, end=61, text="The final spoken sentence."),
        ]))
        self.assertGreater(len(text), 8000)
        self.assertTrue(text.endswith("The final spoken sentence."))
        self.assertEqual(segments[-1]["end"], 61)

    def test_empty_speech_is_not_a_transcript(self):
        with self.assertRaises(ValueError):
            serialize_segments([])

    def test_interrupted_transcription_does_not_return_partial_text(self):
        def interrupted():
            yield SimpleNamespace(start=0, end=1, text="Only the beginning")
            raise RuntimeError("interrupted")
        with self.assertRaises(RuntimeError):
            serialize_segments(interrupted())


if __name__ == "__main__":
    unittest.main()