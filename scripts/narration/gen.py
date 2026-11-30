"""Regenerates the intro narration clips. Run from a folder holding the two Kokoro model files;
copy the resulting *.mp3 and lines.json into src/assets/vo/."""
import json, subprocess, sys
import soundfile as sf
from kokoro_onnx import Kokoro

LINES = {
  "title": "Local First. The personal AI ecosystem.",
  "n1": "It starts with a computer you own. Always on, running your own AI models.",
  "n2": "Beside it, a private vault. Your documents, records and memory, local by default.",
  "n3": "Six specialist agents form your digital workforce.",
  "n4": "Beyond your walls sits Perplexity Cloud, reachable only through a privacy gateway.",
  "n5": "And you. Every objective starts at your desk, and every result returns to it.",
  "m1": "You ask. The orchestrator splits the job and routes each piece. Private work stays home, on your own models.",
  "m2": "A request carrying account numbers is stopped at the gateway.",
  "m3": "A public question passes, and Perplexity Cloud answers on demand.",
  "m4": "Anything with real-world consequences waits for you.",
  "c1": "The agents share what they found.",
  "m5": "You approve. Only then does it go.",
  "m6": "Everything comes together as one finished result, delivered to you.",
  "close": "Local first. Cloud on demand. Human in control.",
}
voice = sys.argv[1] if len(sys.argv) > 1 else "af_heart"
# Model files: kokoro-v1.0.onnx and voices-v1.0.bin from
# https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0
k = Kokoro("kokoro-v1.0.onnx", "voices-v1.0.bin")
out = {}
for key, text in LINES.items():
    samples, sr = k.create(text, voice=voice, speed=0.96, lang="en-us")
    sf.write(f"{key}.wav", samples, sr)
    # trim edge silence, even out loudness, encode small mono mp3
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", f"{key}.wav",
        "-af", "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.12,areverse,loudnorm=I=-17:TP=-1.5:LRA=11,afade=t=in:d=0.02",
        "-ac", "1", "-ar", "24000", "-c:a", "libmp3lame", "-b:a", "56k", f"{key}.mp3"], check=True)
    d = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f"{key}.mp3"]).strip())
    out[key] = {"text": text, "dur": round(d, 2)}
    print(key, out[key]["dur"], text)
json.dump(out, open("lines.json", "w"), indent=1)
print("total", round(sum(v["dur"] for v in out.values()), 1), "s")
