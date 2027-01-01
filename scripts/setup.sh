#!/usr/bin/env bash
# One-time setup on your computer (macOS / Linux / WSL). Needs: node 18+, python 3.10+, ffmpeg.
set -e
HERE="$(cd "$(dirname "$0")/.." && pwd)"
command -v ffmpeg >/dev/null || { echo "Install ffmpeg first (brew install ffmpeg / sudo apt install ffmpeg)"; exit 1; }
cd "$HERE/engine" && npm install && npx playwright install chromium
# dashboard UI (web/dist, served by dashboard/server.py and deployable to Vercel)
cd "$HERE/web" && npm install && npm run build
python3 -m pip install --user numpy scipy soundfile requests truststore pillow "psycopg[binary]" || python3 -m pip install --break-system-packages numpy scipy soundfile requests truststore pillow "psycopg[binary]"
# real-world assets: HDR skies, photo textures, car model + Poly Haven CC0 textures, skies and 3D model packs
# (only some packs: --packs forest,urban,history,island,desert,war,interior)
python3 "$HERE/scripts/get_assets.py" --polyhaven || true
# fonts: Poppins (captions) + Archivo Black (signs), SIL OFL. Bundled for ffmpeg + installed for the user (Chrome).
FD="$HERE/engine/assets/fonts"; mkdir -p "$FD"
GF=https://github.com/google/fonts/raw/main/ofl
for f in poppins/Poppins-Regular.ttf poppins/Poppins-Bold.ttf poppins/Poppins-ExtraBold.ttf archivoblack/ArchivoBlack-Regular.ttf bevietnampro/BeVietnamPro-Regular.ttf bevietnampro/BeVietnamPro-Bold.ttf bevietnampro/BeVietnamPro-ExtraBold.ttf bevietnampro/BeVietnamPro-Black.ttf; do
  [ -f "$FD/$(basename $f)" ] || curl -fsSL -o "$FD/$(basename $f)" "$GF/$f" || echo "!! font $f failed"
done
UF="$HOME/.local/share/fonts"; [ "$(uname)" = "Darwin" ] && UF="$HOME/Library/Fonts"
mkdir -p "$UF" && cp -n "$FD"/*.ttf "$UF"/ 2>/dev/null; command -v fc-cache >/dev/null && fc-cache -f "$UF" >/dev/null || true
# Kokoro: draft voice + the per-character dialogue voices (skip with --no-kokoro)
if [ "$1" != "--no-kokoro" ]; then
  python3 -m pip install --user kokoro-onnx || python3 -m pip install --break-system-packages kokoro-onnx || true
  mkdir -p ~/.cache/kokoro
  for f in kokoro-v1.0.onnx voices-v1.0.bin; do
    [ -f ~/.cache/kokoro/$f ] || curl -fL -o ~/.cache/kokoro/$f https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/$f || echo "!! kokoro $f failed"
  done
fi
# channel badge settings: start from the example
[ -f "$HERE/channel.json" ] || cp "$HERE/channel.example.json" "$HERE/channel.json"
# Default voice: Chatterbox (Resemble AI, MIT licence, offline - fine for monetised videos). Own venv, Python 3.11.
VENV="$HOME/.venvs/chatterbox"
if [ ! -x "$VENV/bin/python" ]; then
  PY311="$(command -v python3.11 || true)"
  if [ -n "$PY311" ]; then "$PY311" -m venv "$VENV"; else echo "!! Python 3.11 not found (brew install python@3.11 / sudo apt install python3.11-venv) - Chatterbox skipped"; fi
fi
if [ -x "$VENV/bin/python" ]; then
  "$VENV/bin/python" -m pip install --upgrade pip
  if command -v nvidia-smi >/dev/null && nvidia-smi -L | grep -q GPU; then
    "$VENV/bin/python" -m pip install torch torchaudio --index-url https://download.pytorch.org/whl/cu124
  elif [ "$(uname)" = "Linux" ]; then
    "$VENV/bin/python" -m pip install torch torchaudio --index-url https://download.pytorch.org/whl/cpu
  fi
  "$VENV/bin/python" -m pip install chatterbox-tts faster-whisper soundfile numpy truststore
  "$VENV/bin/python" -c "import chatterbox, faster_whisper; print('OK  Chatterbox')" || echo "!! Chatterbox install failed - see errors above"
fi
[ -z "$ELEVENLABS_API_KEY" ] && echo "Optional: export ELEVENLABS_API_KEY=... only if you want the ElevenLabs voice (spec voice.provider = elevenlabs)."
[ -z "$SKETCHFAB_TOKEN" ] && echo "Optional: export SKETCHFAB_TOKEN=... to download CC0/CC-BY models with scripts/sketchfab.py."
echo "Setup done. Dashboard: python3 \"$HERE/dashboard/server.py\"  (http://127.0.0.1:8765)"
