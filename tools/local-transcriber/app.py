"""A small desktop window for the computer-run Speakeasy transcriber."""
import json
from pathlib import Path
import queue
import tempfile
import threading
import tkinter as tk
from tkinter import filedialog, messagebox, ttk
from transcribe import download, transcribe, validate_url


def main():
    root = tk.Tk()
    root.title("Speakeasy · Local transcript")
    root.geometry("760x650")
    root.minsize(560, 520)
    frame = ttk.Frame(root, padding=24)
    frame.pack(fill="both", expand=True)
    ttk.Label(frame, text="Turn a video into spoken words", font=("Helvetica", 19, "bold")).pack(anchor="w")
    ttk.Label(frame, text="Runs on your computer. No transcript credits or subscription.", wraplength=650).pack(anchor="w", pady=(6, 18))
    ttk.Label(frame, text="1. Paste a public video link, or choose a video file.").pack(anchor="w")
    url = tk.StringVar()
    entry = ttk.Entry(frame, textvariable=url)
    entry.pack(fill="x", pady=8)
    selected = {"file": None}
    file_label = tk.StringVar(value="No file selected")

    def choose_file():
        value = filedialog.askopenfilename(title="Choose your video or audio")
        if value:
            selected["file"] = Path(value)
            url.set("")
            file_label.set(Path(value).name)

    choose = ttk.Button(frame, text="Choose video / audio file…", command=choose_file)
    choose.pack(anchor="w")
    ttk.Label(frame, textvariable=file_label).pack(anchor="w", pady=(4, 14))
    ttk.Label(frame, text="2. Create the transcript, then review the words.").pack(anchor="w")
    status = tk.StringVar(value="Ready. The first run downloads a free model and may take a few minutes.")
    messages = queue.Queue()
    output = tk.Text(frame, wrap="word", height=12)
    result = {"data": None}

    def worker(link, local_file):
        try:
            with tempfile.TemporaryDirectory(prefix="speakeasy-") as directory:
                if link:
                    messages.put(("status", "Downloading the video…"))
                    media, metadata = download(link, Path(directory))
                else:
                    media, metadata = local_file, {"url": None, "title": local_file.stem}
                messages.put(("status", "Listening to the full audio… First run also downloads the free model."))
                text, segments, language = transcribe(media, "base.en", "en")
            messages.put(("done", {**metadata, "transcript": text, "segments": segments,
                                   "source": "local_audio", "language": language, "complete": True}))
        except Exception as error:
            messages.put(("error", str(error)))

    def start():
        link = url.get().strip()
        local_file = selected["file"]
        try:
            if link:
                validate_url(link)
            elif not local_file or not local_file.is_file():
                raise ValueError("Paste a video link or choose a video/audio file first.")
        except ValueError as error:
            messagebox.showerror("Choose a video", str(error))
            return
        result["data"] = None
        output.delete("1.0", "end")
        for control in (create, choose, entry, copy, save):
            control.configure(state="disabled")
        threading.Thread(target=worker, args=(link, local_file), daemon=True).start()

    create = ttk.Button(frame, text="Create spoken transcript", command=start)
    create.pack(anchor="w", pady=8)
    ttk.Label(frame, textvariable=status, wraplength=650).pack(anchor="w", pady=(0, 8))
    output.pack(fill="both", expand=True)
    ttk.Label(frame, text="3. Copy the words into Speakeasy → Add a video → optional details → What they say.", wraplength=650).pack(anchor="w", pady=(12, 6))
    actions = ttk.Frame(frame)
    actions.pack(fill="x")

    def copy_text():
        root.clipboard_clear()
        root.clipboard_append(output.get("1.0", "end").strip())
        status.set("Copied. Paste into the video's ‘What they say’ box in Speakeasy.")

    def save_text():
        path = filedialog.asksaveasfilename(title="Save full transcript", defaultextension=".txt", initialfile="spoken-transcript.txt")
        if not path:
            return
        try:
            Path(path).write_text(output.get("1.0", "end").strip() + "\n", encoding="utf-8")
            if result["data"]:
                Path(path).with_suffix(".json").write_text(json.dumps(result["data"], indent=2), encoding="utf-8")
            status.set("Saved transcript and original timestamped speech data.")
        except OSError:
            messagebox.showerror("Could not save", "Choose a folder you can write to and try again.")

    copy = ttk.Button(actions, text="Copy transcript", command=copy_text, state="disabled")
    copy.pack(side="left")
    save = ttk.Button(actions, text="Save transcript…", command=save_text, state="disabled")
    save.pack(side="left", padx=8)
    ttk.Label(frame, text="Only use videos you have permission to access. If Instagram blocks a link, choose an authorized local file instead. Review recognition errors. Website analysis and script writing may still use credits.", wraplength=650).pack(anchor="w", pady=(12, 0))

    def check_messages():
        try:
            while True:
                kind, value = messages.get_nowait()
                if kind == "status":
                    status.set(value)
                else:
                    for control in (create, choose, entry):
                        control.configure(state="normal")
                    if kind == "done":
                        result["data"] = value
                        output.insert("1.0", value["transcript"])
                        copy.configure(state="normal")
                        save.configure(state="normal")
                        status.set("Full transcript ready. Review the words before copying." if len(value["transcript"]) <= 8000 else "Full transcript ready, but exceeds the website's 8,000-character limit. Save it locally; nothing was shortened.")
                    else:
                        status.set("Could not finish. No new transcript was created.")
                        messagebox.showerror("Couldn't read the video", value + "\n\nIf the link is blocked, choose a video file you have permission to use.")
        except queue.Empty:
            pass
        root.after(150, check_messages)

    check_messages()
    root.mainloop()


if __name__ == "__main__":
    main()